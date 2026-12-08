import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { createHmac, randomUUID } from "node:crypto"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import mongoose from "mongoose"
import { connectDB } from "../../src/lib/db.js"
import { Admin, Booking, Enquiry, Guest, HotelSettings, Notification, OTPChallenge, Payment, Room, Service, RateLimit } from "../../src/models/index.js"
import { availability, createBooking, createCategoryBooking, findBooking, recordCounterPayment, recordCounterRefund, transitionBooking } from "../../src/services/booking.js"
import { changePassword, login, registerGuest, sessionAccount, signSession } from "../../src/services/auth.js"
import { requestOtp, resetPassword, verifyOtp } from "../../src/services/otp.js"
import { createOrder, handleWebhook, verifyCheckout, reconcilePayment } from "../../src/services/razorpay.js"
import { setupAdmin, setupDatabase, seedDemo, seedProvisionalRooms, seedServices } from "../../src/services/setup.js"
import { adminList, dashboard, guestStatus, saveRoom, saveService, saveSettings, updateEnquiry } from "../../src/services/admin.js"
import { submitEnquiry } from "../../src/services/enquiries.js"
import { guestProfile } from "../../src/services/guest-profile.js"
import { receiptDetails, receiptPDF } from "../../src/services/receipt.js"
import { hash, hotelToday } from "../../src/lib/validation.js"
import { isolatedTestEnvironment } from "../support/isolated-db.js"
import { mockVerify, testCode } from "../support/mock-verify.js"

const password = "FixturePass123!"
const adminInput = { ADMIN_NAME: "Integration administrator", ADMIN_PHONE: "9800000001", ADMIN_EMAIL: "integration@example.test", ADMIN_PASSWORD: password }
const asGuest = (phone, fullName) => ({ fullName, phone, password, confirmPassword: password })
const guestRecovery = account => ({ accountType: "guest", identifier: account.phone })
const elapsedCooldown = phone => RateLimit.updateOne({ key: "verify-resend:" + hash(phone) }, { $set: { expiresAt: new Date(0) } })
const future = days => new Date(Date.parse(hotelToday() + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10)
let first, second, admin, room
const bookingInput = (start, end, paymentMethod = "PAY_AT_COUNTER") => ({
  roomId: String(room._id), checkInDate: future(start), checkOutDate: future(end), numberOfGuests: 2,
  paymentMethod, idempotencyKey: randomUUID()
})
before(async () => {
  Object.assign(process.env, isolatedTestEnvironment("integration", "http://localhost:3100"))
  await connectDB()
  const setup = await setupDatabase()
  assert.match(setup.database, /^grand_hotel_chaman_test_integration/)
  await seedServices()
  await seedDemo()
  assert.equal(await setupAdmin(adminInput), true)
  admin = await Admin.findOne({ email: adminInput.ADMIN_EMAIL }).lean()
  room = await Room.findOne({ roomType: "AC" }).lean()
  first = await registerGuest(asGuest("9000000001", "First Guest"), "setup")
  second = await registerGuest(asGuest("9000000002", "Second Guest"), "setup")
})
after(async () => { await mongoose.disconnect() })

test("idempotent setup and database-level validation against duplicate and invalid phones", async () => {
  await setupDatabase()
  await seedServices()
  await seedDemo()
  assert.equal(await Service.countDocuments(), 6)
  assert.equal(await Room.countDocuments(), 2)
  assert.equal(await setupAdmin({ ...adminInput, ADMIN_PASSWORD: "Overwritten123!" }), false)
  for (const raw of [{}, { phone: null }, { phone: "" }, { phone: 9999999999 }, { phone: "9999999999" }]) {
    await assert.rejects(Guest.collection.insertOne({ ...raw }), error => error.code === 121)
  }
  const duplicates = await Promise.allSettled([
    registerGuest(asGuest("9000000003", "Concurrent One"), "race"),
    registerGuest(asGuest("+91 9000000003", "Concurrent Two"), "race")
  ])
  assert.deepEqual(duplicates.map(item => item.status).sort(), ["fulfilled", "rejected"])
  assert.equal(await Guest.countDocuments({ email: { $exists: true } }), 0)
})
test("admin email/mobile login, guest separation and persistent throttling", async ({ mock }) => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() })
  for (const identifier of [" INTEGRATION@EXAMPLE.TEST ", "9800000001"]) {
    const account = await login("admin", { identifier, password }, "integr")
    assert.equal(String(account._id), String(admin._id))
  }
  await assert.rejects(login("admin", { identifier: adminInput.ADMIN_EMAIL, password: "Overwritten123!" }, "integr"), { status: 401 })
  const guestToken = signSession("guest", first)
  const request = { cookies: { get: () => ({ value: guestToken }) } }
  assert.equal(String((await sessionAccount(request, "guest"))._id), String(first._id))
  await assert.rejects(sessionAccount(request, "admin"), { status: 401 })
  for (let i = 0; i < 8; i++) await assert.rejects(login("guest", { identifier: "9010000001", password }, "rate"), { status: 401 })
  await assert.rejects(login("guest", { identifier: "9010000001", password }, "other"), { status: 429 })
})
test("OTP expiry, single use, reset grant and session invalidation", async () => {
  const mock = mockVerify()
  const oldGuest = await registerGuest(asGuest("9000000042", "Recovering Guest"), "setup")
  const expiredGuest = await registerGuest(asGuest("9000000043", "Expired Guest"), "setup")
  const expired = await requestOtp({ accountType: "guest", identifier: expiredGuest.phone }, "otp", mock)
  await OTPChallenge.updateOne({ challengeId: expired.challengeId }, { $set: { codeExpiresAt: new Date(0) } })
  await assert.rejects(verifyOtp({ challengeId: expired.challengeId, code: testCode }, "otp", mock), /expired/)
  assert.equal(mock.checks, 0)
  const valid = await requestOtp({ accountType: "guest", identifier: oldGuest.phone }, "otp", mock)
  const responses = await Promise.allSettled([1, 2].map(() => verifyOtp({ challengeId: valid.challengeId, code: testCode }, "otp", mock)))
  const passed = responses.filter(vote => vote.status === "fulfilled")
  assert.equal(passed.length, 1)
  const input = { challengeId: valid.challengeId, grant: passed[0].value.grant, password: "ChangedGuest123!", confirmPassword: "ChangedGuest123!" }
  const oldToken = signSession("guest", oldGuest)
  await assert.rejects(resetPassword(input, "otp"), { code: "OTP_UNAVAILABLE" })
  assert.equal((await Guest.findById(oldGuest._id)).phoneVerifiedAt, undefined)
  await assert.rejects(resetPassword({ ...input, grant: "b".repeat(64) }, "otp", mock), /invalid/)
  await resetPassword(input, "otp", mock)
  await assert.rejects(resetPassword(input, "otp", mock), /expired|used/)
  await assert.rejects(sessionAccount({ cookies: { get: () => ({ value: oldToken }) } }, "guest"), { status: 401 })
  assert.ok((await Guest.findById(oldGuest._id)).phoneVerifiedAt)

})
test("concurrency, ownership, checkout boundary, capacity, history, counter and PDF", async () => {
  const a = bookingInput(2, 5)
  const b = bookingInput(3, 6)
  await assert.rejects(createBooking(first, { ...a, totalAmountInPaise: 1 }), /Unsupported/)
  await assert.rejects(createBooking(first, { ...a, numberOfGuests: 3 }), /accommodate/)
  const result = await Promise.allSettled([createBooking(first, a), createBooking(second, b)])
  assert.equal(result.filter(item => item.status === "fulfilled").length, 1)
  const winner = result.find(item => item.status === "fulfilled").value
  const owner = String(winner.guestId) === String(first._id) ? first : second
  const loser = owner === first ? second : first
  await assert.rejects(findBooking(String(winner._id), loser._id), { status: 404 })
  const retry = await createBooking(owner, owner === first ? a : b)
  assert.equal(String(retry._id), String(winner._id))
  assert.equal(winner.totalAmountInPaise, 179700)
  assert.equal(winner.paymentStatus, "UNPAID")
  assert.equal((await dashboard({})).revenueInPaise, 0)
  assert.equal((await createBooking(loser, bookingInput(owner === first ? 5 : 6, 7))).bookingStatus, "CONFIRMED")
  await assert.rejects(saveRoom({ operationalStatus: "MAINTENANCE" }, String(room._id)), { status: 409 })
  await saveRoom({ priceInPaise: 61000 }, String(room._id))
  assert.equal((await Booking.findById(winner._id)).roomPriceSnapshot.priceInPaise, 59900)
  const settlements = await Promise.allSettled([recordCounterPayment(winner, admin._id), recordCounterPayment(winner, admin._id)])
  assert.equal(settlements.filter(result => result.status === "fulfilled").length, 1)
  assert.equal(settlements.find(result => result.status === "rejected").reason.status, 409)
  assert.equal(await Payment.countDocuments({ bookingId: winner._id }), 1)
  assert.equal((await dashboard({})).revenueInPaise, 179700)
  const fresh = await findBooking(String(winner._id))
  await assert.rejects(transitionBooking(fresh, "CHECKED_OUT"), { status: 409 })
  await assert.rejects(transitionBooking(fresh, "CANCELLED", "Changed plans", true), { status: 409 })
  await HotelSettings.updateOne({ singleton: "hotel" }, { $set: { allowGuestCancellation: true } })
  const cancelled = await transitionBooking(fresh, "CANCELLED", "Changed plans", true)
  assert.equal(cancelled.paymentStatus, "REFUND_PENDING")
  assert.equal(await Room.countDocuments({ _id: room._id, "allocations.bookingId": winner._id }), 0)
  assert.equal((await Payment.findOne({ bookingId: winner._id })).refundStatus, "PENDING")
  await Promise.all([recordCounterRefund(cancelled, admin._id), recordCounterRefund(cancelled, admin._id)])
  assert.equal((await Payment.findOne({ bookingId: winner._id })).refundedAmountInPaise, 179700)
  assert.equal((await dashboard({})).revenueInPaise, 0)
  assert.match((await receiptPDF(receiptDetails(fresh))).subarray(0, 8).toString(), /^%PDF-/)
})
test("whole stay is recoverable after interruption and expired holds cannot clean another owner", async () => {
  const input = bookingInput(20, 24)
  await assert.rejects(createBooking(first, input, async () => { throw new Error("Simulated interruption") }), /interruption/)
  const unfinished = await Booking.findOne({ idempotencyKey: input.idempotencyKey })
  assert.equal(unfinished.bookingStatus, "ALLOCATING")
  assert.ok(await Room.exists({ _id: room._id, "allocations.bookingId": unfinished._id }))
  assert.equal((await createBooking(first, input)).bookingStatus, "CONFIRMED")
  const hold = await createBooking(first, bookingInput(25, 29, "RAZORPAY"))
  await Booking.updateOne({ _id: hold._id }, { $set: { holdExpiresAt: new Date(0) } })
  const [replacement] = await Promise.all([
    createBooking(second, bookingInput(26, 28)),
    availability({ checkInDate: future(26), checkOutDate: future(28), numberOfGuests: 2 })
  ])
  assert.equal((await findBooking(String(hold._id))).bookingStatus, "EXPIRED")
  assert.ok(await Room.exists({ _id: room._id, "allocations.bookingId": replacement._id }))
  assert.equal(await Room.exists({ _id: room._id, "allocations.bookingId": hold._id }), null)
})

const sign = raw => createHmac("sha256", "mock-secret").update(raw).digest("hex")
const orders = new Map()
const payments = new Map()
const provider = {
  available: () => true, keyId: () => "rzp_test_fixture",
  createOrder: async input => {
    const entity = { ...input, id: "order_" + orders.size }
    orders.set(entity.id, entity)
    return entity
  },
  ordersByReceipt: async receipt => [...orders.values()].filter(order => order.receipt === receipt),
  order: async id => orders.get(id), payment: async id => payments.get(id)
}
async function checkout(at) {
  const booking = await createBooking(first, bookingInput(at, at + 1, "RAZORPAY"))
  const order = await createOrder(first, { bookingId: String(booking._id) }, provider)
  return { booking, order }
}
function rawEvent(event, paymentId) {
  return Buffer.from(JSON.stringify({ event, payload: { payment: { entity: { id: paymentId } } } }))
}
function capture(order, paymentId, change = {}) {
  payments.set(paymentId, { id: paymentId, order_id: order.orderId, amount: order.amount, currency: "INR", status: "captured", captured: true, ...change })
}
test("provider capture, failed delivery, duplicate signed events and verified refund", async () => {
  const { booking, order } = await checkout(31)
  assert.equal((await createOrder(first, { bookingId: String(booking._id) }, provider)).orderId, order.orderId)
  const paymentId = "pay_first"
  capture(order, paymentId, { status: "failed", captured: false })
  const failed = rawEvent("payment.failed", paymentId)
  await handleWebhook(failed, sign(failed), provider, "mock-secret")
  assert.equal((await Booking.findById(booking._id)).bookingStatus, "PENDING_PAYMENT")
  capture(order, paymentId)
  const input = { bookingId: String(booking._id), orderId: order.orderId, paymentId, signature: sign(order.orderId + "|" + paymentId) }
  await assert.rejects(verifyCheckout(first, { ...input, signature: "bad" }, provider, "mock-secret"))
  await assert.rejects(verifyCheckout(second, input, provider, "mock-secret"), { status: 404 })
  const raw = rawEvent("payment.captured", paymentId)
  await assert.rejects(handleWebhook(raw, "invalid", provider, "mock-secret"), { status: 401 })
  const [confirmed] = await Promise.all([
    verifyCheckout(first, input, provider, "mock-secret"), handleWebhook(raw, sign(raw), provider, "mock-secret"), handleWebhook(raw, sign(raw), provider, "mock-secret")
  ])
  assert.equal(confirmed.bookingStatus, "CONFIRMED")
  assert.equal(confirmed.paymentStatus, "PAID")
  assert.equal(await Payment.countDocuments({ providerPaymentId: paymentId }), 1)
  assert.equal(await Notification.countDocuments({ relatedEntityId: booking._id, type: "ONLINE_PAYMENT" }), 1)
  const cancelled = await transitionBooking(await Booking.findById(booking._id).lean(), "CANCELLED", "Changed plans")
  assert.equal(cancelled.paymentStatus, "REFUND_PENDING")
  capture(order, paymentId, { status: "refunded", amount_refunded: order.amount })
  const refund = rawEvent("refund.processed", paymentId)
  await handleWebhook(refund, sign(refund), provider, "mock-secret")
  assert.equal((await Booking.findById(booking._id)).paymentStatus, "REFUNDED")
  assert.equal((await Payment.findOne({ providerPaymentId: paymentId })).refundStatus, "REFUNDED")
})
test("guest profile reports real Razorpay channels, expires holds read-only and excludes anonymous enquiries", async () => {
  const owner = await registerGuest(asGuest("9000000180", "Guest Profile Ledger"), "profile-ledger")
  for (const [offset, method] of [[310, "upi"], [312, "netbanking"]]) {
    const booking = await createBooking(owner, bookingInput(offset, offset + 1, "RAZORPAY"))
    const order = await createOrder(owner, { bookingId: String(booking._id) }, provider)
    const paymentId = "pay_channel" + offset
    capture(order, paymentId, { method })
    await reconcilePayment(paymentId, { account: owner, provider })
    if (method === "upi") await Booking.updateOne({ _id: booking._id }, { $set: { bookingStatus: "CHECKED_OUT" } })
  }
  const hold = await createBooking(owner, bookingInput(314, 315, "RAZORPAY"))
  await Booking.updateOne({ _id: hold._id }, { $set: { holdExpiresAt: new Date(0) } })
  const enquiry = { fullName: owner.fullName, phone: owner.phone, service: "restaurant", message: "Profile enquiry fixture" }
  const owned = await submitEnquiry({ ...enquiry, idempotencyKey: randomUUID() }, owner, "profile-ledger")
  await submitEnquiry({ ...enquiry, idempotencyKey: randomUUID() }, null, "profile-ledger")
  await Enquiry.updateOne({ enquiryReference: owned.enquiryReference }, { $set: { adminNotes: "Internal test note" } })
  const profile = await guestProfile(owner, 1, 1)
  assert.deepEqual(profile.summary, { total: 3, upcoming: 1, completed: 1, cancelled: 0, pendingPayments: 0 })
  const channels = profile.bookings.items.filter(item => item.payment.hasReceipt).map(item => item.payment.channel)
  assert.deepEqual(channels.sort(), ["netbanking", "upi"])
  assert.equal(profile.bookings.items.find(item => item._id.equals(hold._id)).bookingStatus, "EXPIRED")
  assert.equal((await Booking.findById(hold._id)).bookingStatus, "PENDING_PAYMENT")
  assert.deepEqual(profile.enquiries.items.map(item => item.reference), [owned.enquiryReference])
  assert.ok(!Object.hasOwn(profile.enquiries.items[0], "adminNotes"))
  assert.ok(!Object.hasOwn(profile.bookings.items.find(item => item.payment.channel === "upi").payment, "providerPaymentId"))
})

test("late capture and wrong amount enter reconciliation without rebooking", async () => {
  for (const [at, late] of [[39, true], [42, false]]) {
    const { booking, order } = await checkout(at)
    let replacement
    if (late) {
      await Booking.updateOne({ _id: booking._id }, { $set: { holdExpiresAt: new Date(0) } })
      replacement = await createBooking(second, bookingInput(at, at + 1))
    }
    const paymentId = "pay_review" + at
    capture(order, paymentId, late ? {} : { amount: 123 })
    const raw = rawEvent("payment.captured", paymentId)
    await handleWebhook(raw, sign(raw), provider, "mock-secret")
    assert.equal((await Booking.findById(booking._id)).bookingStatus, "REQUIRES_REVIEW")
    assert.equal((await Payment.findOne({ providerPaymentId: paymentId })).status, "REQUIRES_REVIEW")
    if (replacement) assert.ok(await Room.exists({ _id: room._id, "allocations.bookingId": replacement._id }))
  }
})
test("service enquiry retries share one reference and notification", async () => {
  const input = { fullName: "Test Guest", phone: first.phone, service: "conference-hall", eventDate: future(8), numberOfGuests: 20, message: "Meeting venue availability", idempotencyKey: randomUUID() }
  const count = await Booking.countDocuments()
  const [a, b] = await Promise.all([submitEnquiry(input, first, "enquiry"), submitEnquiry(input, first, "enquiry")])
  assert.equal(a.enquiryReference, b.enquiryReference)
  const record = await Enquiry.findOne({ enquiryReference: a.enquiryReference })
  assert.equal(record.status, "NEW")
  assert.equal(await Booking.countDocuments(), count)
  assert.equal(await Notification.countDocuments({ relatedEntityId: record._id }), 1)
})

test("invalid calendar stays are rejected before booking or allocation", async () => {
  for (const dates of [
    { checkInDate: future(60), checkOutDate: future(60) },
    { checkInDate: future(-1), checkOutDate: future(1) },
    { checkInDate: future(61), checkOutDate: future(60) },
    { checkInDate: "2026-02-30", checkOutDate: future(62) }
  ]) {
    const input = { ...bookingInput(60, 62), ...dates }
    await assert.rejects(createBooking(first, input), { status: 400 })
    assert.equal(await Booking.countDocuments({ idempotencyKey: input.idempotencyKey }), 0)
  }
})

test("duplicate submissions allocate one whole stay and different rooms can book concurrently", async () => {
  const other = await Room.findOne({ roomType: "NON_AC" }).lean()
  const input = bookingInput(65, 68)
  const [a, b, independent] = await Promise.all([
    createBooking(first, input), createBooking(first, input),
    createBooking(second, { ...bookingInput(65, 68), roomId: String(other._id) })
  ])
  assert.equal(String(a._id), String(b._id))
  assert.equal(independent.bookingStatus, "CONFIRMED")
  assert.equal(await Booking.countDocuments({ idempotencyKey: input.idempotencyKey }), 1)
  const allocations = (await Room.findById(room._id).lean()).allocations.filter(row => row.bookingId.equals(a._id))
  assert.equal(allocations.length, 1)
  assert.equal(allocations[0].checkInDate.toISOString().slice(0, 10), future(65))
  assert.equal(allocations[0].checkOutDate.toISOString().slice(0, 10), future(68))
  await assert.rejects(createBooking(first, { ...input, numberOfGuests: 1 }), { status: 409 })
  await assert.rejects(createBooking(second, bookingInput(65, 68)), { status: 409 })
  const single = await createBooking(second, bookingInput(68, 69))
  assert.equal(single.numberOfNights, 1)
})

test("a separate process exits after allocation and a retry resumes the same booking", async () => {
  const input = bookingInput(71, 74)
  await assert.rejects(promisify(execFile)(process.execPath,
    ["tests/support/interrupted-allocation.js", JSON.stringify({ guestId: String(first._id), input })],
    { env: process.env, timeout: 15000 }), error => error.code === 23)
  const draft = await Booking.findOne({ idempotencyKey: input.idempotencyKey }).lean()
  assert.equal(draft.bookingStatus, "ALLOCATING")
  assert.equal(await Payment.countDocuments({ bookingId: draft._id }), 0)
  assert.equal(await Room.countDocuments({ _id: room._id, "allocations.bookingId": draft._id }), 1)
  await assert.rejects(createBooking(second, bookingInput(72, 73)), { status: 409 })
  const recovered = await createBooking(first, input)
  assert.equal(String(recovered._id), String(draft._id))
  assert.equal(recovered.bookingStatus, "CONFIRMED")
  assert.equal(recovered.paymentStatus, "UNPAID")
})

test("maintenance and inactive inventory are excluded and checkout requires a recorded payment", async () => {
  const staged = await saveRoom({
    roomNumber: "AUDIT-201", roomType: "AC", title: "Audit room", description: "Isolated test inventory", priceInPaise: 59900, capacity: 2
  })
  const id = String(staged._id)
  const input = { ...bookingInput(0, 1), roomId: id }
  for (const change of [{ operationalStatus: "MAINTENANCE" }, { operationalStatus: "ACTIVE", isActive: false }]) {
    await saveRoom(change, id)
    await assert.rejects(createBooking(first, input), { status: 409 })
    const matches = await availability({ checkInDate: future(0), checkOutDate: future(1), numberOfGuests: 2 })
    assert.equal(matches.some(available => String(available._id) === id), false)
  }
  await saveRoom({ isActive: true, priceInPaise: 63000 }, id)
  const booked = await createBooking(first, input)
  assert.equal(booked.totalAmountInPaise, 63000)
  assert.match(receiptDetails(booked).title, /Payment Due/)
  const checkedIn = await transitionBooking(booked, "CHECKED_IN")
  await assert.rejects(transitionBooking(checkedIn, "CHECKED_OUT"), { status: 409 })
  const paid = await recordCounterPayment(checkedIn, admin._id)
  assert.match(receiptDetails(paid).title, /Paid/)
  await assert.rejects(recordCounterPayment(paid, admin._id), { status: 409 })
  assert.equal((await transitionBooking(paid, "CHECKED_OUT")).bookingStatus, "CHECKED_OUT")
  const futureBooking = await createBooking(first, { ...bookingInput(75, 76), roomId: id })
  await assert.rejects(transitionBooking(futureBooking, "CHECKED_IN"), { status: 409 })
  await transitionBooking(futureBooking, "CANCELLED", "Audit date released")
  assert.equal((await createBooking(second, { ...bookingInput(75, 76), roomId: id })).bookingStatus, "CONFIRMED")
})

test("admin session expiry, guest password storage and deactivation are enforced", async () => {
  const claims = { accountType: "admin", version: admin.sessionVersion }
  const opts = { algorithm: "HS256", audience: "admin", issuer: "grand-hotel-chaman", subject: String(admin._id) }
  for (const token of [
    jwt.sign(claims, process.env.JWT_SECRET, { ...opts, expiresIn: -1 }),
    jwt.sign(claims, process.env.JWT_SECRET, opts)
  ]) {
    await assert.rejects(sessionAccount({ cookies: { get: () => ({ value: token }) } }, "admin"), { status: 401 })
  }
  const guest = await registerGuest(asGuest("9000000201", "Archive Guest"), "audit")
  assert.equal((await Guest.findById(guest._id).lean()).passwordHash, undefined)
  const stored = await Guest.findById(guest._id).select("+passwordHash").lean()
  assert.notEqual(stored.passwordHash, password)
  assert.equal(await bcrypt.compare(password, stored.passwordHash), true)
  const token = signSession("guest", guest)
  await guestStatus(String(guest._id), { isActive: false })
  await assert.rejects(sessionAccount({ cookies: { get: () => ({ value: token }) } }, "guest"), { status: 401 })
  await assert.rejects(login("guest", { identifier: guest.phone, password }, "archive"), { status: 401 })
  await guestStatus(String(guest._id), { isActive: true })
  await assert.rejects(sessionAccount({ cookies: { get: () => ({ value: token }) } }, "guest"), { status: 401 })
})

test("OTP resend, guess limit and reset grant expiry are enforced with mock delivery", async () => {
  const accounts = await Promise.all(["9000000202", "9000000203"].map((phone, index) =>
    registerGuest(asGuest(phone, "OTP Audit Guest " + index), "audit")
  ))
  const delivery = mockVerify()
  const request = account => requestOtp({ accountType: "guest", identifier: account.phone }, "otp-audit", delivery)
  const { challengeId } = await request(accounts[0])
  await assert.rejects(request(accounts[0]), { status: 429 })
  assert.equal(delivery.sends, 1)
  for (let guess = 0; guess < 5; guess++) {
    await assert.rejects(verifyOtp({ challengeId, code: "000000" }, "otp-audit", delivery), { status: 400 })
  }
  await assert.rejects(verifyOtp({ challengeId, code: testCode }, "otp-audit", delivery), { status: 400 })
  assert.equal((await OTPChallenge.findOne({ challengeId }).lean()).attempts, 5)
  const reset = await request(accounts[1])
  const { grant } = await verifyOtp({ challengeId: reset.challengeId, code: testCode }, "otp-audit", delivery)
  await OTPChallenge.updateOne({ challengeId: reset.challengeId }, { $set: { resetExpiresAt: new Date(0) } })
  await assert.rejects(resetPassword({ challengeId: reset.challengeId, grant, password, confirmPassword: password }, "otp-audit", delivery), /expired/)
  assert.equal(String((await login("guest", { identifier: accounts[1].phone, password }, "otp-audit"))._id), String(accounts[1]._id))
})

test("online orders use stored totals and only correct captured payments contribute revenue", async () => {
  const before = (await dashboard({})).revenueInPaise
  const { booking, order } = await checkout(79)
  assert.equal(orders.get(order.orderId).amount, booking.totalAmountInPaise)
  assert.equal(orders.get(order.orderId).currency, "INR")
  await assert.rejects(createOrder(second, { bookingId: String(booking._id) }, provider), { status: 404 })
  const paymentId = "pay_stage"
  capture(order, paymentId, { status: "authorized", captured: false })
  assert.equal((await reconcilePayment(paymentId, { provider })).bookingStatus, "PENDING_PAYMENT")
  capture(order, paymentId, { captured: false })
  await assert.rejects(reconcilePayment(paymentId, { provider }), { status: 409 })
  assert.equal((await dashboard({})).revenueInPaise, before)
  capture(order, paymentId)
  assert.equal((await reconcilePayment(paymentId, { provider })).paymentStatus, "PAID")
  const old = rawEvent("payment.failed", paymentId)
  await handleWebhook(old, sign(old), provider, "mock-secret")
  assert.equal((await Booking.findById(booking._id)).paymentStatus, "PAID")
  capture(order, paymentId, { amount_refunded: 100 })
  await reconcilePayment(paymentId, { provider })
  capture(order, paymentId)
  await reconcilePayment(paymentId, { provider })
  assert.equal((await Payment.findOne({ providerPaymentId: paymentId })).refundStatus, "PARTIAL")
  assert.equal((await dashboard({})).revenueInPaise, before + order.amount - 100)
  const wrong = await checkout(81)
  capture(wrong.order, "pay_wrongcurrency", { currency: "USD" })
  assert.equal((await reconcilePayment("pay_wrongcurrency", { provider })).bookingStatus, "REQUIRES_REVIEW")
  assert.equal((await Payment.findOne({ providerPaymentId: "pay_wrongcurrency" })).status, "REQUIRES_REVIEW")
  assert.equal((await dashboard({})).revenueInPaise, before + order.amount - 100)
})

test("hotel settings use validated persisted values and production statistics exclude demo rooms", async () => {
  await assert.rejects(saveSettings({ checkInTime: "25:00" }), { status: 400 })
  const updated = await saveSettings({ hotelName: "Isolated Hotel", checkInTime: "13:30", checkOutTime: "10:15", taxBasisPoints: 250 })
  assert.equal(updated.checkInTime, "13:30")
  const approved = await saveRoom({ roomNumber: "116", roomType: "NON_AC", title: "Physical inventory fixture",
    description: "Approved test room", priceInPaise: 74100, capacity: 1 })
  const previous = process.env.NODE_ENV
  try {
    process.env.NODE_ENV = "production"
    const snapshot = await dashboard({})
    assert.equal(snapshot.totalRooms, 1)
    assert.equal(snapshot.activeRooms, 1)
    assert.equal(snapshot.nonAcRooms, 1)
    await assert.rejects(saveRoom({ roomNumber: "117", roomType: "AC", title: "Outside inventory",
      description: "Invalid physical room", priceInPaise: 59900, capacity: 1 }), { status: 400 })
    assert.equal((await availability({ checkInDate: future(84), checkOutDate: future(85), numberOfGuests: 1 })).some(room => room.isDemo), false)
    await assert.rejects(createBooking(first, bookingInput(84, 85)), { status: 409 })
  } finally {
    process.env.NODE_ENV = previous
    await Room.deleteOne({ _id: approved._id })
  }
})

test("provisional inventory is repeatable and category booking assigns distinct rooms at the approved amount", async () => {
  assert.deepEqual(await seedProvisionalRooms(), { created: 20, proposed: 20 })
  assert.deepEqual(await seedProvisionalRooms(), { created: 0, proposed: 20 })
  assert.equal(await Room.countDocuments({ isProvisional: true, roomType: "AC", priceInPaise: 59900, capacity: 2 }), 10)
  assert.equal(await Room.countDocuments({ isProvisional: true, roomType: "NON_AC", priceInPaise: 49900, capacity: 2 }), 10)
  const dates = { checkInDate: future(86), checkOutDate: future(88), numberOfGuests: 2, roomType: "NON_AC" }
  const matches = await availability(dates)
  assert.equal(matches.filter(room => room.isProvisional).length, 10)
  const cap = matches[0].totalAmountInPaise
  const input = { ...dates, paymentMethod: "PAY_AT_COUNTER", idempotencyKey: randomUUID(), maxTotalAmountInPaise: cap }
  const [a, replay, b] = await Promise.all([
    createCategoryBooking(first, input), createCategoryBooking(first, input),
    createCategoryBooking(second, { ...input, idempotencyKey: randomUUID() })
  ])
  assert.equal(String(a._id), String(replay._id))
  assert.notEqual(String(a.roomId), String(b.roomId))
  assert.ok([a, b].every(booking => booking.totalAmountInPaise === cap && booking.roomPriceSnapshot.isProvisional))
  assert.equal((await availability(dates)).length, matches.length - 2)
  await assert.rejects(createCategoryBooking(first, { ...input, maxTotalAmountInPaise: cap - 1 }), { status: 409 })
  await assert.rejects(createCategoryBooking(first, {
    ...input, idempotencyKey: randomUUID(), maxTotalAmountInPaise: cap - 1
  }), { code: "CATEGORY_UNAVAILABLE" })
  const previousEnv = process.env.NODE_ENV
  process.env.NODE_ENV = "production"
  try {
    assert.ok((await availability(dates)).every(room => !room.isProvisional && !room.isDemo))
  } finally {
    process.env.NODE_ENV = previousEnv
  }
})

test("expired category payment hold cannot be silently replaced by retrying the same key", async () => {
  const dates = { checkInDate: future(91), checkOutDate: future(92), numberOfGuests: 2, roomType: "AC" }
  const [room] = await availability(dates)
  const input = { ...dates, paymentMethod: "RAZORPAY", idempotencyKey: randomUUID(), maxTotalAmountInPaise: room.totalAmountInPaise }
  const held = await createCategoryBooking(first, input)
  await Booking.updateOne({ _id: held._id }, { $set: { holdExpiresAt: new Date(0) }, $unset: { createdNotice: 1 } })
  await assert.rejects(createCategoryBooking(first, input), { code: "HOLD_EXPIRED" })
  assert.equal((await findBooking(String(held._id))).bookingStatus, "EXPIRED")
})

test("backend nightly-rate examples and a sold-out category are enforced", async () => {
  await saveSettings({ taxBasisPoints: 0 })
  for (const [type, documentedRate] of [["AC", 59900], ["NON_AC", 49900]]) {
    for (const nights of [1, 2, 3, 5]) {
      const dates = { checkInDate: future(100), checkOutDate: future(100 + nights), numberOfGuests: 2, roomType: type }
      const available = await availability(dates)
      assert.equal(available.filter(item => item.isProvisional).length, 10)
      assert.ok(available.filter(item => item.isProvisional).every(item => item.numberOfNights === nights &&
        item.totalAmountInPaise === documentedRate * nights))
    }
  }
  const dates = { checkInDate: future(103), checkOutDate: future(104), numberOfGuests: 2, roomType: "NON_AC" }
  const input = { ...dates, paymentMethod: "PAY_AT_COUNTER", maxTotalAmountInPaise: 49900 }
  const results = []
  for (let index = 0, count = (await availability(dates)).length; index < count; index++) {
    results.push(await createCategoryBooking(index % 2 ? first : second, { ...input, idempotencyKey: randomUUID() }))
  }
  assert.equal(new Set(results.map(item => String(item.roomId))).size, results.length)
  assert.deepEqual(await availability(dates), [])
  await assert.rejects(createCategoryBooking(first, { ...input, idempotencyKey: randomUUID() }), { code: "CATEGORY_UNAVAILABLE" })
  await assert.rejects(createCategoryBooking(first, { ...input, idempotencyKey: randomUUID(), maxTotalAmountInPaise: -1 }), { status: 400 })
})

test("room identity and management filters preserve records", async () => {
  const values = { roomNumber: "AUDIT-303", roomType: "AC", title: "Filter Audit Room",
    description: "Isolated test inventory", priceInPaise: 59900, capacity: 2, amenities: ["Wi-Fi"] }
  const added = await saveRoom(values)
  await assert.rejects(saveRoom(values), { code: 11000 })
  await assert.rejects(saveRoom({ images: ["/images/rooms/missing.jpeg"] }, String(added._id)), { status: 400 })
  const edited = await saveRoom({ capacity: 3, amenities: ["Wi-Fi", "Ceiling fan"], priceInPaise: 61000,
    images: ["/images/rooms/ac.jpeg"], operationalStatus: "MAINTENANCE" }, String(added._id))
  assert.equal(edited.capacity, 3)
  assert.equal(edited.priceInPaise, 61000)
  assert.deepEqual(edited.amenities, ["Wi-Fi", "Ceiling fan"])
  assert.deepEqual(edited.images, ["/images/rooms/ac.jpeg"])
  assert.equal((await adminList("rooms", { search: values.roomNumber, status: "MAINTENANCE", roomType: "AC" })).total, 1)
  const [pageOne, pageTwo] = await Promise.all([
    adminList("rooms", { roomType: "AC", page: "1", limit: "1" }),
    adminList("rooms", { roomType: "AC", page: "2", limit: "1" })
  ])
  assert.equal(pageOne.total, pageTwo.total)
  assert.equal(pageTwo.items.length, 1)
  assert.notEqual(String(pageOne.items[0]._id), String(pageTwo.items[0]._id))
  assert.equal((await saveRoom({ isActive: false }, String(added._id))).isActive, false)
  assert.equal((await saveRoom({ isActive: true, operationalStatus: "ACTIVE" }, String(added._id))).operationalStatus, "ACTIVE")
  const found = await adminList("guests", { search: first.phone })
  assert.equal(found.total, 1)
  assert.equal(found.items[0].passwordHash, undefined)
})

test("guest password change invalidates prior sessions and requires the current password", async () => {
  const guest = await registerGuest(asGuest("9000000204", "Password Audit Guest"), "phase3-password")
  const token = signSession("guest", guest)
  const replacement = "ReplacementPass123!"
  const update = { currentPassword: password, password: replacement, confirmPassword: replacement }
  await assert.rejects(changePassword("guest", guest, { ...update, currentPassword: "WrongPass123!" }), { status: 400 })
  await changePassword("guest", guest, update)
  await assert.rejects(sessionAccount({ cookies: { get: () => ({ value: token }) } }, "guest"), { status: 401 })
  await assert.rejects(login("guest", { identifier: guest.phone, password }, "phase3-password"), { status: 401 })
  assert.equal(String((await login("guest", { identifier: guest.phone, password: replacement }, "phase3-password"))._id), String(guest._id))
})

test("all six services accept and retain an independently managed enquiry", async () => {
  const slugs = ["restaurant", "birthday-party", "engagement", "conference-hall", "reception", "marriage-party"]
  for (const [index, slug] of slugs.entries()) {
    const input = { fullName: "Local Fixture Guest", phone: "90000003" + String(index).padStart(2, "0"),
      service: slug, message: "Please confirm provisional availability", idempotencyKey: randomUUID() }
    const created = await submitEnquiry(input, null, "phase3-services")
    const record = await Enquiry.findOne({ enquiryReference: created.enquiryReference })
    const updated = await updateEnquiry(String(record._id), { status: "CONTACTED", adminNotes: "Fixture handled" })
    assert.equal(updated.status, "CONTACTED")
    assert.equal(updated.adminNotes, "Fixture handled")
    assert.equal((await Service.findById(updated.serviceId).lean()).slug, slug)
    assert.equal(await Notification.countDocuments({ relatedEntityId: record._id }), 1)
  }
})

test("last physical room admits one winner under a burst of concurrent requests", async () => {
  const requests = Array.from({ length: 12 }, (_, index) =>
    createBooking(index % 2 ? first : second, bookingInput(120, 123))
  )
  const results = await Promise.allSettled(requests)
  const winners = results.filter(result => result.status === "fulfilled")
  assert.equal(winners.length, 1)
  assert.ok(results.filter(result => result.status === "rejected").every(result => result.reason.status === 409))
  const record = winners[0].value
  const allocations = (await Room.findById(room._id).lean()).allocations.filter(item =>
    item.checkInDate < record.checkOutDate && item.checkOutDate > record.checkInDate)
  assert.deepEqual(allocations.map(item => String(item.bookingId)), [String(record._id)])
})

test("concurrent late capture and a replacement booking cannot claim the same allocation", async () => {
  const { booking, order } = await checkout(124)
  await Booking.updateOne({ _id: booking._id }, { $set: { holdExpiresAt: new Date(0) } })
  const id = "pay_expiryrace"
  capture(order, id)
  const event = rawEvent("payment.captured", id)
  const [, replacement] = await Promise.all([
    handleWebhook(event, sign(event), provider, "mock-secret"),
    createBooking(second, bookingInput(124, 125))
  ])
  assert.equal((await Booking.findById(booking._id)).bookingStatus, "REQUIRES_REVIEW")
  assert.equal((await Payment.findOne({ providerPaymentId: id })).status, "REQUIRES_REVIEW")
  assert.equal(await Room.exists({ _id: room._id, "allocations.bookingId": booking._id }), null)
  assert.ok(await Room.exists({ _id: room._id, "allocations.bookingId": replacement._id }))
})

test("concurrent cancellation and replacement booking preserve the new allocation", async () => {
  const original = await createBooking(first, bookingInput(126, 128))
  const replacementRequest = bookingInput(126, 128)
  const [cancelled, attempted] = await Promise.allSettled([
    transitionBooking(original, "CANCELLED", "Changed plans"),
    createBooking(second, replacementRequest)
  ])
  assert.equal(cancelled.status, "fulfilled")
  assert.equal(cancelled.value.bookingStatus, "CANCELLED")
  if (attempted.status === "rejected") assert.equal(attempted.reason.status, 409)
  const replacement = attempted.status === "fulfilled" ? attempted.value
    : await createBooking(second, { ...replacementRequest, idempotencyKey: randomUUID() })
  await transitionBooking(cancelled.value, "CANCELLED", "Changed plans")
  const allocations = (await Room.findById(room._id).lean()).allocations.filter(item =>
    item.checkInDate < original.checkOutDate && item.checkOutDate > original.checkInDate
  )
  assert.deepEqual(allocations.map(item => String(item.bookingId)), [String(replacement._id)])
  assert.equal((await Booking.findById(original._id)).bookingStatus, "CANCELLED")
})

test("lost Razorpay order response recovers the original provider order without another create", async () => {
  const booking = await createBooking(first, bookingInput(130, 131, "RAZORPAY"))
  const input = { bookingId: String(booking._id) }
  let created
  let attempts = 0
  const interrupted = { ...provider, createOrder: async fields => {
    attempts++
    created = await provider.createOrder(fields)
    throw new Error("Provider response interrupted after write")
  } }
  await assert.rejects(createOrder(second, input, interrupted), { status: 404 })
  await assert.rejects(createOrder(first, { ...input, amount: 1 }, interrupted), { status: 400 })
  await assert.rejects(createOrder(first, input, interrupted), /Provider response interrupted/)
  await assert.rejects(createOrder(first, input, interrupted), { status: 409 })
  await Booking.updateOne({ _id: booking._id }, { $set: { orderLeaseUntil: new Date(0) } })
  await assert.rejects(createOrder(first, input, { ...interrupted, ordersByReceipt: async () => [] }), { status: 409 })
  const recovered = await Promise.all([createOrder(first, input, interrupted), createOrder(first, input, interrupted)])
  assert.equal(attempts, 1)
  assert.deepEqual(recovered.map(order => order.orderId), [created.id, created.id])
  assert.equal((await Booking.findById(booking._id)).orderId, created.id)
  assert.equal((await Booking.findById(booking._id)).bookingStatus, "PENDING_PAYMENT")
})

test("admin password rotation preserves identity, revokes old sessions and blocks bootstrap overwrite", async () => {
  const initially = await login("admin", { identifier: adminInput.ADMIN_EMAIL, password }, "rotation-email")
  const oldTokens = [signSession("admin", initially), signSession("admin", initially)]
  const nextPassword = "FixtureRotatedPassword456!"
  const data = { currentPassword: password, password: nextPassword, confirmPassword: nextPassword }
  await assert.rejects(changePassword("admin", initially, { ...data, currentPassword: nextPassword }), { status: 400 })
  await changePassword("admin", initially, data)
  for (const value of oldTokens) {
    await assert.rejects(sessionAccount({ cookies: { get: () => ({ value }) } }, "admin"), { status: 401 })
  }
  await assert.rejects(login("admin", { identifier: adminInput.ADMIN_EMAIL, password }, "rotation-email"), { status: 401 })
  const byEmail = await login("admin", { identifier: adminInput.ADMIN_EMAIL, password: nextPassword }, "rotation-email")
  const byPhone = await login("admin", { identifier: adminInput.ADMIN_PHONE, password: nextPassword }, "rotation-phone")
  assert.equal(String(byEmail._id), String(initially._id))
  assert.equal(String(byPhone._id), String(initially._id))
  const rotated = await Admin.findById(initially._id).select("+passwordHash").lean()
  assert.equal(bcrypt.getRounds(rotated.passwordHash), 12)
  assert.equal(await setupAdmin(adminInput), false)
  assert.equal((await Admin.findById(initially._id).select("+passwordHash")).passwordHash, rotated.passwordHash)
})

test("management filters and dashboard reflect the fixture records without guest auth fields", async () => {
  const date = future(134)
  const before = await dashboard({ date })
  const booking = await createBooking(first, bookingInput(134, 136))
  const bookingId = String(booking._id)
  const bookings = await adminList("bookings", { search: booking.bookingReference, date, roomType: "AC", status: "CONFIRMED", paymentStatus: "UNPAID" })
  assert.deepEqual(bookings.items.map(item => String(item._id)), [bookingId])
  const byGuest = await adminList("bookings", { search: booking.guestName, guestId: String(first._id), date })
  assert.deepEqual(byGuest.items.map(item => String(item._id)), [bookingId])
  const guests = await adminList("guests", { search: first.phone, page: "1", limit: "1" })
  assert.equal(String(guests.items[0]._id), String(first._id))
  assert.equal(Object.hasOwn(guests.items[0], "passwordHash"), false)
  assert.equal(Object.hasOwn(guests.items[0], "sessionVersion"), false)
  assert.equal((await guestStatus(String(first._id), { isActive: false })).isActive, false)
  assert.equal((await guestStatus(String(first._id), { isActive: true })).isActive, true)
  const pending = await adminList("payments", { search: booking.bookingReference, provider: "COUNTER", status: "PENDING", refundStatus: "NONE" })
  assert.equal(pending.items[0].bookingId.roomPriceSnapshot.roomType, "AC")
  const after = await dashboard({ date })
  for (const metric of ["totalBookings", "confirmedBookings", "checkIns", "checkOuts", "counterDue"]) {
    assert.equal(after[metric], before[metric] + 1, metric)
  }
  assert.equal(after.availableRooms, before.availableRooms - 1)
  for (const metric of ["guests", "totalRooms", "activeRooms", "maintenanceRooms", "cancelledBookings", "enquiries", "revenueInPaise"]) {
    assert.equal(after[metric], before[metric], metric)
  }
  assert.ok(after.recent.some(item => String(item.relatedEntityId) === bookingId))
})

test("registration, password login and both counter booking paths work without mobile verification", async () => {
  const input = asGuest("9000000305", "Unverified Booking Guest")
  await assert.rejects(registerGuest({ ...input, phone: "+449000000305" }, "pending"), { status: 400 })
  await assert.rejects(registerGuest({ ...input, phoneVerifiedAt: new Date() }, "pending"), /Unsupported/)
  const guest = await registerGuest(input, "pending")
  assert.equal(guest.smsConsentAt, undefined)
  assert.equal(guest.phoneVerifiedAt, undefined)
  assert.equal(await OTPChallenge.countDocuments({ accountId: guest._id }), 0)
  const account = await login("guest", { identifier: guest.phone, password }, "pending")
  assert.equal(String(account._id), String(guest._id))
  const physical = await createBooking(account, bookingInput(155, 156))
  const category = await createCategoryBooking(account, { roomType: "AC", maxTotalAmountInPaise: 65000,
    checkInDate: future(156), checkOutDate: future(157), numberOfGuests: 2, paymentMethod: "PAY_AT_COUNTER",
    idempotencyKey: randomUUID() })
  for (const booking of [physical, category]) {
    assert.equal(booking.bookingStatus, "CONFIRMED")
    assert.equal(booking.paymentStatus, "UNPAID")
  }
  assert.equal((await Guest.findById(guest._id)).phoneVerifiedAt, undefined)
})

test("resends reuse the same challenge, retaining expiry and attempts across delivery", async () => {
  const guest = await registerGuest(asGuest("9000000306", "Resending Guest"), "resends")
  const provider = mockVerify()
  const sent = await requestOtp(guestRecovery(guest), "resends", provider)
  await assert.rejects(requestOtp(guestRecovery(guest), "resends", provider), { code: "OTP_COOLDOWN" })
  await assert.rejects(verifyOtp({ challengeId: sent.challengeId, code: "000000" }, "resends", provider), { code: "OTP_INVALID" })
  const before = await OTPChallenge.findOne({ challengeId: sent.challengeId }).lean()
  for (let resend = 0; resend < 3; resend++) {
    await elapsedCooldown(guest.phone)
    const retry = await requestOtp(guestRecovery(guest), "resends", provider)
    assert.equal(retry.challengeId, sent.challengeId)
    assert.equal(+retry.expiresAt, +sent.expiresAt)
  }
  await elapsedCooldown(guest.phone)
  await assert.rejects(requestOtp(guestRecovery(guest), "resends", provider), { status: 429 })
  const after = await OTPChallenge.findOne({ challengeId: sent.challengeId }).lean()
  assert.equal(after.attempts, 1)
  assert.equal(after.providerSid, before.providerSid)
  assert.equal(Object.hasOwn(after, "otpDigest"), false)
  assert.equal(provider.sends, 4)
})

test("OTP request limits fail closed without credentials, and provider timeout is sanitized", async () => {
  const guest = await registerGuest(asGuest("9000000307", "Provider Audit Guest"), "timeout")
  await assert.rejects(requestOtp(guestRecovery(guest), "missing"), { code: "OTP_UNAVAILABLE" })
  await assert.rejects(verifyOtp({ challengeId: "a".repeat(64), code: testCode }, "missing"), { code: "OTP_UNAVAILABLE" })
  const timedOut = { available: () => true, start: async () => { throw new Error("provider transport detail") } }
  const failed = await requestOtp(guestRecovery(guest), "timeout", timedOut)
  assert.match(failed.message, /If the registered mobile number is eligible/)
  await assert.rejects(verifyOtp({ challengeId: failed.challengeId, code: testCode }, "timeout", timedOut), { code: "OTP_INVALID" })
  assert.equal((await Guest.findById(guest._id)).phoneVerifiedAt, undefined)
  const retry = await registerGuest(asGuest("9000000308", "Other IP Limit Guest"), "timeout")
  process.env.OTP_SMS_IP_LIMIT = "1"
  try {
    await requestOtp(guestRecovery(retry), "small-limit", mockVerify())
    await assert.rejects(requestOtp(guestRecovery(guest), "small-limit", mockVerify()), { status: 429 })
  } finally { process.env.OTP_SMS_IP_LIMIT = "" }
})

test("recovery rejects legacy verification challenges and preserves the phone lease", async () => {
  const guest = await registerGuest(asGuest("9000000309", "Purpose Audit Guest"), "purpose")
  const provider = mockVerify()
  const legacy = await OTPChallenge.create({ purpose: "PHONE_VERIFY", accountType: "guest", accountId: guest._id,
    boundPhone: guest.phone, phone: guest.phone, activePhone: guest.phone, sessionVersion: guest.sessionVersion,
    challengeId: "a".repeat(64), providerSid: "legacy-test-sid", channel: "sms",
    codeExpiresAt: new Date(Date.now() + 60000), expiresAt: new Date(Date.now() + 60000) })
  await assert.rejects(verifyOtp({ challengeId: legacy.challengeId, code: testCode }, "purpose", provider), { code: "OTP_INVALID" })
  const occupied = await requestOtp(guestRecovery(guest), "purpose", provider)
  const unknown = await requestOtp({ accountType: "guest", identifier: "9000000310" }, "purpose", provider)
  assert.equal(occupied.message, unknown.message)
  assert.equal(provider.sends, 0)
  assert.equal(provider.checks, 0)
  await OTPChallenge.updateOne({ _id: legacy._id }, { $set: { expiresAt: new Date(0) } })
  await elapsedCooldown(guest.phone)
  const recovery = await requestOtp(guestRecovery(guest), "purpose", provider)
  assert.match((await verifyOtp({ challengeId: recovery.challengeId, code: testCode }, "purpose", provider)).grant, /^[a-f0-9]{64}$/)
  assert.equal((await Guest.findById(guest._id)).phoneVerifiedAt, undefined)
})

test("admin recovery requires enrolled SMS and preserves the role while invalidating previous sessions", async () => {
  const provider = mockVerify()
  const unverified = await Admin.findById(admin._id).lean()
  const input = { accountType: "admin", identifier: unverified.phone }
  await assert.rejects(requestOtp({ ...input, channel: "email" }, "admin-recovery", provider), { status: 400 })
  await assert.rejects(requestOtp({ ...input, identifier: unverified.email }, "admin-recovery", provider), { status: 400 })
  const decoy = await requestOtp(input, "admin-recovery", provider)
  assert.equal(provider.sends, 0)
  await assert.rejects(verifyOtp({ challengeId: decoy.challengeId, code: testCode }, "admin-recovery", provider), { status: 400 })
  await elapsedCooldown(unverified.phone)
  // Represent a previously verified administrator in this isolated test database.
  const enrolled = await Admin.findByIdAndUpdate(unverified._id, { $set: { phoneVerifiedAt: new Date() } }, { returnDocument: "after" }).lean()
  await elapsedCooldown(unverified.phone)
  const wrongRole = await requestOtp({ ...input, accountType: "guest" }, "admin-recovery", provider)
  await assert.rejects(verifyOtp({ challengeId: wrongRole.challengeId, code: testCode }, "admin-recovery", provider), { status: 400 })
  await elapsedCooldown(unverified.phone)
  const { challengeId } = await requestOtp(input, "admin-recovery", provider)
  const { grant } = await verifyOtp({ challengeId, code: testCode }, "admin-recovery", provider)
  const newPassword = "SMSRecoveryFixture123!"
  const reset = { challengeId, grant, password: newPassword, confirmPassword: newPassword }
  const old = signSession("admin", enrolled)
  const resetResults = await Promise.allSettled([1, 2].map(() => resetPassword(reset, "admin-recovery", provider)))
  assert.equal(resetResults.filter(item => item.status === "fulfilled").length, 1)
  await assert.rejects(sessionAccount({ cookies: { get: () => ({ value: old }) } }, "admin"), { status: 401 })
  const updated = await Admin.findById(enrolled._id).select("+passwordHash").lean()
  assert.equal(updated.email, enrolled.email)
  assert.equal(updated.phone, enrolled.phone)
  assert.equal(updated.role, "ADMIN")
  assert.equal(updated.sessionVersion, enrolled.sessionVersion + 1)
  assert.equal(bcrypt.getRounds(updated.passwordHash), 12)
  assert.ok(await bcrypt.compare(newPassword, updated.passwordHash))
  for (const identifier of [updated.email, updated.phone]) {
    assert.equal(String((await login("admin", { identifier, password: newPassword }, "admin-recovery"))._id), String(enrolled._id))
  }
})

test("forgotten-password SMS rejects mobile change fields", async () => {
  const guest = await registerGuest(asGuest("9000000311", "Recovery Only Guest"), "recovery-only")
  const provider = mockVerify()
  await assert.rejects(requestOtp({ phone: "+919000000312", password }, "recovery-only", provider), /Unsupported/)
  await assert.rejects(verifyOtp({ challengeId: "a".repeat(64), code: testCode, change: true }, "recovery-only", provider), /Unsupported/)
  assert.equal(provider.sends, 0)
  assert.equal((await Guest.findById(guest._id)).phone, guest.phone)
})

test("admin service pricing and activation preserve service IDs and enquiries validate independent IST event times", async () => {
  const account = await registerGuest(asGuest("9802222644", "Service Activation Fixture"), "fixture-events")
  const fixture = await saveService({ slug: "event-time-test", name: "Event time fixture", description: "Synthetic service catalogue fixture",
    images: [], priceInPaise: 12345, displayOrder: 9 })
  const id = String(fixture._id)
  const request = { service: fixture.slug, eventDate: future(163), eventTime: "21:30", numberOfGuests: 16,
    message: "Synthetic event details", specialInstructions: "Synthetic instructions", idempotencyKey: randomUUID() }
  await assert.rejects(submitEnquiry(request, account, "fixture-events"), { status: 404 })
  const active = await saveService({ isActive: true }, id)
  assert.equal(String(active._id), id)
  assert.equal(active.priceInPaise, 12345)
  assert.equal((await saveService({ isActive: true }, id)).isActive, true)
  await assert.rejects(submitEnquiry({ ...request, eventTime: "25:00" }, account, "fixture-events"), { status: 400 })
  await assert.rejects(submitEnquiry({ ...request, numberOfGuests: 0 }, account, "fixture-events"), { status: 400 })
  const result = await submitEnquiry(request, account, "fixture-events")
  const enquiry = await Enquiry.findOne({ enquiryReference: result.enquiryReference }).lean()
  assert.equal(enquiry.phone, account.phone)
  assert.equal(enquiry.eventTime, "21:30")
  assert.equal(enquiry.specialInstructions, request.specialInstructions)
  assert.equal(String(enquiry.serviceId), id)
  const notifications = await adminList("notifications", { limit: 100 })
  assert.ok(notifications.items.some(item => item.enquiry?.phone === account.phone && String(item.relatedEntityId) === String(enquiry._id)))
  await saveService({ isActive: false }, id)
  assert.equal(await Service.countDocuments({ slug: fixture.slug }), 1)
  assert.equal(String((await Enquiry.findById(enquiry._id).lean()).serviceId), id)
})
