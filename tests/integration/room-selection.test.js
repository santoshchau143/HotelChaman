import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import mongoose from "mongoose"
import { connectDB } from "../../src/lib/db.js"
import { hotelToday } from "../../src/lib/validation.js"
import { Booking, Guest } from "../../src/models/index.js"
import { adminBookingRecords, adminList, saveRoom } from "../../src/services/admin.js"
import { registerGuest } from "../../src/services/auth.js"
import { availability, createBooking, findBooking, recordCounterPayment } from "../../src/services/booking.js"
import { bookingPaymentDetails, guestProfile } from "../../src/services/guest-profile.js"
import { receiptDetails, receiptPDF } from "../../src/services/receipt.js"
import { setupDatabase } from "../../src/services/setup.js"
import { isolatedTestEnvironment } from "../support/isolated-db.js"

const day = offset => new Date(Date.parse(hotelToday()) + offset * 86400000).toISOString().slice(0, 10)
const stay = (offset, roomType, numberOfGuests = 2) => ({ checkInDate: day(offset), checkOutDate: day(offset + 1), numberOfGuests, roomType })
const password = "RoomSelectionFixture123!"
const register = (phone, fullName) => registerGuest({ fullName, phone, password, confirmPassword: password }, "phase-15-fixture")
let first, second, ac, secondAC, nonAC, inactive, small

before(async () => {
  Object.assign(process.env, isolatedTestEnvironment("selection", "http://127.0.0.1:3100"))
  await connectDB()
  const setup = await setupDatabase()
  assert.match(setup.database, /^grand_hotel_chaman_test_selection/)
  const room = (roomNumber, roomType, extra) => saveRoom({ roomNumber, roomType, title: roomNumber,
    description: "Synthetic room selection fixture", priceInPaise: 71234, capacity: 3, ...extra })
  const fixtures = await Promise.all([
    register("9802222101", "श्रद्धा Zoë Fixture"), register("9802222102", "Other Selection Fixture"),
    room("AC-201", "AC", { amenities: ["Wi-Fi"], images: ["/images/rooms/ac.jpeg"] }),
    room("AC-202", "AC"), room("NON-301", "NON_AC"),
    room("AC-203", "AC", { isActive: false }), room("AC-204", "AC", { capacity: 1 })
  ])
  const [guest, otherGuest, firstAC, nextAC, standard, disabled, single] = fixtures
  first = guest
  second = otherGuest
  ac = firstAC
  secondAC = nextAC
  nonAC = standard
  inactive = disabled
  small = single
})
after(async () => { await mongoose.disconnect() })

function selection(room, offset, extra = {}) {
  return { ...stay(offset, room.roomType), roomId: String(room._id), roomNumber: room.roomNumber, paymentMethod: "PAY_AT_COUNTER",
    idempotencyKey: randomUUID(), expectedTotalAmountInPaise: room.priceInPaise, ...extra }
}

test("availability exposes actual room numbers, configured amenities, photos and prices in both categories", async () => {
  const results = await availability(stay(7, "AC"))
  assert.deepEqual(results.map(room => room.roomNumber), ["AC-201", "AC-202"])
  assert.deepEqual(results[0].amenities, ["Wi-Fi"])
  assert.deepEqual(results[0].images, ["/images/rooms/ac.jpeg"])
  assert.equal(results[0].capacity, 3)
  assert.equal(results[0].totalAmountInPaise, ac.priceInPaise)
  assert.equal(results[0].guestMobile, undefined)
  assert.deepEqual((await availability(stay(7, "NON_AC"))).map(room => room.roomNumber), ["NON-301"])
  assert.deepEqual(await availability(stay(7, "AC", 4)), [])
})

test("each category books the exact selected number and the guest profile reflects it", async () => {
  for (const room of [secondAC, nonAC]) {
    const input = selection(room, 9)
    const booked = await createBooking(first, input)
    assert.equal(String(booked.roomId), String(room._id))
    assert.equal(booked.roomPriceSnapshot.roomNumber, room.roomNumber)
    assert.equal(booked.roomPriceSnapshot.roomType, room.roomType)
    assert.equal(String((await createBooking(first, input))._id), String(booked._id))
    await assert.rejects(findBooking(String(booked._id), second._id), { status: 404 })
  }
  const profile = await guestProfile(first, 1, 1)
  assert.deepEqual(profile.bookings.items.map(booking => booking.roomPriceSnapshot.roomNumber).sort(), ["AC-202", "NON-301"])
  assert.ok(profile.bookings.items.every(booking => booking.guestMobile === undefined && booking.hasConfirmation))
  assert.equal((await guestProfile(second, 1, 1)).bookings.total, 0)
})

test("invalid, inactive, wrong-category and over-capacity selections fail at the server", async () => {
  await assert.rejects(createBooking(first, selection(ac, 10, { roomId: "invalid-room" })), { status: 400 })
  await assert.rejects(createBooking(first, selection(ac, 10, { roomId: String(new mongoose.Types.ObjectId()) })), { code: "ROOM_UNAVAILABLE" })
  await assert.rejects(createBooking(first, selection(inactive, 10)), { code: "ROOM_UNAVAILABLE" })
  await assert.rejects(createBooking(first, selection(ac, 10, { roomType: "NON_AC" })), { code: "ROOM_UNAVAILABLE" })
  await assert.rejects(createBooking(first, selection(small, 10)), { status: 400 })
  await assert.rejects(createBooking(first, selection(ac, 10, { roomNumber: secondAC.roomNumber })), { code: "ROOM_UNAVAILABLE" })
})

test("the selected room uses trusted pricing and rejects a changed or manipulated total", async () => {
  for (const total of [1, ac.priceInPaise + 1]) {
    await assert.rejects(createBooking(first, selection(ac, 11, { expectedTotalAmountInPaise: total })), { code: "PRICE_CHANGED" })
  }
  await assert.rejects(createBooking(first, selection(ac, 11, { totalAmountInPaise: 1 })), { status: 400 })
  await assert.rejects(createBooking(first, selection(ac, 11, { expectedTotalAmountInPaise: undefined })), { status: 400 })
  assert.equal((await createBooking(first, selection(ac, 11))).totalAmountInPaise, ac.priceInPaise)
})

test("concurrent exact-room requests have one winner and never fall back to another room", async () => {
  const results = await Promise.allSettled([createBooking(first, selection(ac, 13)), createBooking(second, selection(ac, 13))])
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1)
  assert.equal(results.find(result => result.status === "rejected").reason.code, "ROOM_ALLOCATION_LOST")
  assert.deepEqual((await availability(stay(13, "AC"))).map(room => room.roomNumber), [secondAC.roomNumber])
  assert.equal((await createBooking(second, selection(ac, 14))).roomPriceSnapshot.roomNumber, ac.roomNumber)
})

test("admin search and receipt show the trusted mobile and payment state, including historical fallback", async () => {
  const historicalGuest = await register("9802222103", "Historical Guest Fixture")
  const booked = await createBooking(historicalGuest, selection(ac, 15))
  const getMobile = async () => (await adminBookingRecords([await findBooking(String(booked._id))]))[0].guestMobile
  assert.equal(await getMobile(), historicalGuest.phone)
  const byRoom = await adminList("bookings", { search: ac.roomNumber, date: day(15) })
  assert.equal(byRoom.items[0].guestMobile, historicalGuest.phone)
  const byPhone = await adminList("bookings", { search: "9802222103", date: day(15) }, { privateSearch: true })
  assert.equal(String(byPhone.items[0]._id), String(booked._id))
  const due = receiptDetails(booked, undefined, undefined, { guestMobile: await getMobile(), payment: bookingPaymentDetails(booked, []) })
  assert.match(due.title, /Payment Due/)
  assert.equal(Object.fromEntries(due.rows)["Receipt number"], undefined)
  assert.deepEqual(due.rows.find(([label]) => label === "Amount paid"), ["Amount paid", "₹0"])
  const paid = await recordCounterPayment(booked, new mongoose.Types.ObjectId())
  const receipt = receiptDetails(paid, undefined, undefined, { guestMobile: await getMobile(), payment: bookingPaymentDetails(paid, []) })
  assert.match(receipt.title, /Paid/)
  const rows = Object.fromEntries(receipt.rows)
  assert.equal(rows["Receipt number"], "RC-" + booked.bookingReference)
  assert.equal(rows["Registered mobile"], historicalGuest.phone)
  assert.equal(rows["Outstanding amount"], "₹0")
  assert.equal((await receiptPDF(receipt)).subarray(0, 5).toString(), "%PDF-")
  await Booking.updateOne({ _id: booked._id }, { $unset: { guestMobile: 1 } })
  assert.equal(await getMobile(), historicalGuest.phone)
  await Guest.deleteOne({ _id: historicalGuest._id })
  assert.equal(await getMobile(), null)
  const legacy = receiptDetails({ ...paid, receiptNumber: undefined, stayPolicy: undefined })
  assert.equal(Object.fromEntries(legacy.rows)["Receipt number"], undefined)
  assert.equal(Object.fromEntries(legacy.rows)["Check-in time"], undefined)
  const historical = receiptDetails({ ...paid, receiptNumber: "HISTORICAL-42" }, undefined, undefined,
    { guestMobile: await getMobile(), payment: bookingPaymentDetails(paid, []) })
  const historyRows = Object.fromEntries(historical.rows)
  assert.equal(historyRows["Receipt number"], "HISTORICAL-42")
  assert.equal(historyRows["Registered mobile"], "Not available.")
})

test("an archived room stays reachable through historical bookings and cannot accept a new booking", async () => {
  const booked = await createBooking(first, selection(secondAC, 21))
  const { Room } = await import("../../src/models/index.js")
  await Room.updateOne({ _id: secondAC._id }, { $set: { archivedAt: new Date(), isActive: false } })
  await assert.rejects(createBooking(first, selection(secondAC, 23)), { code: "ROOM_UNAVAILABLE" })
  assert.ok(!(await availability(stay(23, "AC"))).some(room => String(room._id) === String(secondAC._id)))
  const historical = await findBooking(String(booked._id), first._id)
  assert.equal(historical.roomPriceSnapshot.roomNumber, secondAC.roomNumber)
  assert.equal(Object.fromEntries(receiptDetails(historical).rows)["Check-out time"], "By 11:00 AM IST")
})
