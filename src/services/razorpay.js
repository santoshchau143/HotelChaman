import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { Booking, Payment, Room } from "../models/index.js"
import { check, fields, objectId, string } from "../lib/validation.js"
import { issuedReceipt, findBooking, notify, publicBooking, refreshBooking } from "./booking.js"

export function validSignature(raw, signature, secret) {
  if (!secret || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false
  const expected = createHmac("sha256", secret).update(raw).digest()
  return timingSafeEqual(expected, Buffer.from(signature, "hex"))
}
const keyId = () => process.env.RAZORPAY_KEY_ID
const keySecret = () => process.env.RAZORPAY_KEY_SECRET
export function razorpayReady() {
  return Boolean(keyId()?.startsWith("rzp_test_") && keySecret() && process.env.RAZORPAY_WEBHOOK_SECRET)
}
async function request(path, payload) {
  check(razorpayReady(), "Online payments are temporarily unavailable. Choose Pay at Counter.", 503)
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: payload ? "POST" : "GET", signal: AbortSignal.timeout(9000), cache: "no-store",
    headers: {
      Authorization: "Basic " + Buffer.from(keyId() + ":" + keySecret()).toString("base64"),
      ...(payload ? { "Content-Type": "application/json" } : {})
    },
    ...(payload ? { body: JSON.stringify(payload) } : {})
  })
  check(response.ok, "Payment provider is temporarily unavailable.", 502)
  return response.json()
}
const liveProvider = {
  available: razorpayReady, keyId,
  createOrder: input => request("orders", input),
  ordersByReceipt: async receipt => (await request("orders?" + new URLSearchParams({ receipt, count: "100" }))).items,
  payment: id => request("payments/" + encodeURIComponent(id)),
  order: id => request("orders/" + encodeURIComponent(id))
}
export const providerId = (value, prefix) => {
  const id = string(value, "payment reference", 5, 80)
  check(new RegExp("^" + prefix + "_[A-Za-z0-9]+$").test(id), "Invalid payment reference.")
  return id
}

export async function createOrder(account, input, provider = liveProvider) {
  fields(input, ["bookingId"])
  check(provider.available(), "Online payments are temporarily unavailable. Choose Pay at Counter.", 503)
  const booking = await findBooking(input.bookingId, account._id)
  check(booking.paymentMethod === "RAZORPAY" && booking.bookingStatus === "PENDING_PAYMENT", "This booking cannot create a payment order.", 409)
  let orderId = booking.orderId
  if (!orderId) {
    const lease = randomBytes(18).toString("hex")
    const leased = await Booking.findOneAndUpdate({
      _id: booking._id, bookingStatus: "PENDING_PAYMENT", orderId: null, orderLeaseToken: null,
      $expr: { $gt: ["$holdExpiresAt", "$$NOW"] }
    }, { $set: { orderLeaseUntil: new Date(Date.now() + 20000), orderLeaseToken: lease } }, { returnDocument: "after" })
    let result
    let leaseToken = lease
    if (leased) {
      result = await provider.createOrder({
        amount: booking.totalAmountInPaise, currency: "INR", receipt: booking.bookingReference,
        notes: { bookingId: String(booking._id) }
      })
    } else {
      const fresh = await findBooking(input.bookingId, account._id)
      check(fresh.bookingStatus === "PENDING_PAYMENT", "The payment hold expired. Search again.", 409)
      orderId = fresh.orderId
      if (!orderId) {
        check(fresh.orderLeaseToken && fresh.orderLeaseUntil <= new Date(), "Payment order is being prepared. Try again shortly.", 409)
        leaseToken = fresh.orderLeaseToken
        // A provider timeout can occur after creation. Recover by receipt without issuing another create request.
        const orders = await provider.ordersByReceipt(booking.bookingReference)
        const matches = orders.filter(order => order.receipt === booking.bookingReference && order.notes?.bookingId === String(booking._id))
        check(matches.length === 1 && orders.length < 100, "The payment order could not be recovered. Check your booking or contact the hotel.", 409)
        result = matches[0]
      }
    }
    if (result) {
      orderId = providerId(result.id, "order")
      check(result.amount === booking.totalAmountInPaise && result.currency === "INR", "Payment order amount does not match.", 502)
      const saved = await Booking.updateOne({
        _id: booking._id, orderLeaseToken: leaseToken, orderId: null, bookingStatus: "PENDING_PAYMENT",
        $expr: { $gt: ["$holdExpiresAt", "$$NOW"] }
      }, { $set: { orderId }, $unset: { orderLeaseToken: 1, orderLeaseUntil: 1 } })
      if (!saved.modifiedCount) {
        const fresh = await findBooking(input.bookingId, account._id)
        check(fresh.bookingStatus === "PENDING_PAYMENT" && fresh.orderId === orderId, "The payment hold expired. Search again.", 409)
      }
    }
  }
  return { orderId, keyId: provider.keyId(), amount: booking.totalAmountInPaise, currency: "INR" }
}

async function paymentBooking(payment, provider) {
  const known = await Booking.findOne({ orderId: payment.order_id, paymentMethod: "RAZORPAY" }).lean()
  if (known) return known
  const order = await provider.order(providerId(payment.order_id, "order"))
  const id = order?.notes?.bookingId
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) return null
  const booking = await Booking.findOne({ _id: id, paymentMethod: "RAZORPAY" }).lean()
  return booking && order.receipt === booking.bookingReference ? booking : null
}
async function upsertProviderPayment(booking, payment) {
  const filter = { providerPaymentId: payment.id }
  const insert = {
    bookingId: booking._id, guestId: booking.guestId, provider: "RAZORPAY", method: "RAZORPAY",
    amountInPaise: payment.amount, currency: payment.currency, providerOrderId: payment.order_id,
    status: payment.status === "failed" ? "FAILED" : "PENDING",
    ...(["upi", "netbanking"].includes(payment.method) ? { channel: payment.method } : {})
  }
  try { await Payment.updateOne(filter, { $setOnInsert: insert }, { upsert: true }) } catch (error) {
    if (error.code !== 11000) throw error
  }
}

export async function reconcilePayment(paymentId, { account, expectedOrderId, expectedBookingId, provider = liveProvider } = {}) {
  const payment = await provider.payment(providerId(paymentId, "pay"))
  check(payment.id === paymentId && (!expectedOrderId || payment.order_id === expectedOrderId), "Payment does not match the order.", 409)
  const booking = await paymentBooking(payment, provider)
  if (!booking && !account) return null
  check(booking && (!account || String(booking.guestId) === String(account._id)) && (!expectedBookingId || String(booking._id) === expectedBookingId), "Payment booking not found.", 404)
  check(Number.isSafeInteger(payment.amount) && payment.amount > 0 && typeof payment.currency === "string" && /^[A-Z]{3}$/.test(payment.currency), "Invalid provider payment amount or currency.", 502)
  if (!["failed", "captured", "refunded"].includes(payment.status)) return refreshBooking(booking)
  await upsertProviderPayment(booking, payment)
  if (payment.status === "failed") {
    await Booking.updateOne({ _id: booking._id, orderId: payment.order_id, bookingStatus: "PENDING_PAYMENT", paymentStatus: "PENDING" }, {
      $set: { paymentStatus: "FAILED", latestFailedProviderPaymentId: payment.id }
    })
    return refreshBooking(await Booking.findById(booking._id).lean())
  }
  check(payment.captured === true || payment.status === "refunded", "Payment capture is not verified.", 409)
  const paidAt = new Date()
  const eligible = payment.amount === booking.totalAmountInPaise && payment.currency === booking.currency && booking.orderId === payment.order_id
  const owner = eligible && await Room.exists({ _id: booking.roomId, "allocations.bookingId": booking._id })
  const refundedAmountInPaise = Number.isSafeInteger(payment.amount_refunded) && payment.amount_refunded > 0
    ? Math.min(payment.amount_refunded, payment.amount) : 0
  if (owner && !refundedAmountInPaise) {
    await Booking.updateOne({
      _id: booking._id, orderId: payment.order_id, bookingStatus: "PENDING_PAYMENT",
      $expr: { $gt: ["$holdExpiresAt", "$$NOW"] }
    }, { $set: { bookingStatus: "CONFIRMED", paymentStatus: "PAID", acceptedProviderPaymentId: payment.id, paidAt, ...issuedReceipt(booking, paidAt) }, $unset: { holdExpiresAt: 1 } })
  }
  let fresh = await Booking.findById(booking._id).lean()
  const accepted = fresh.acceptedProviderPaymentId === payment.id
  if (!accepted) {
    await Booking.updateOne({
      _id: booking._id, orderId: payment.order_id, bookingStatus: { $in: ["PENDING_PAYMENT", "EXPIRED"] }
    }, { $set: { bookingStatus: "REQUIRES_REVIEW", paymentStatus: "REFUND_PENDING" } })
    fresh = await Booking.findById(booking._id).lean()
  }
  const finalAccepted = fresh.acceptedProviderPaymentId === payment.id
  await Payment.updateOne({ providerPaymentId: payment.id, status: { $in: ["PENDING", "FAILED"] } }, {
    $set: { status: finalAccepted ? "RECEIVED" : "REQUIRES_REVIEW", paidAt, ...(!finalAccepted ? { refundStatus: "PENDING" } : {}) }
  })
  if (refundedAmountInPaise) {
    const refunded = refundedAmountInPaise === payment.amount
    await Payment.updateOne({ providerPaymentId: payment.id, refundedAmountInPaise: { $lt: refundedAmountInPaise } }, {
      $set: { refundedAmountInPaise, refundStatus: refunded ? "REFUNDED" : "PARTIAL", refundedAt: new Date() }
    })
    if (refunded && (finalAccepted || fresh.bookingStatus === "REQUIRES_REVIEW")) {
      await Booking.updateOne({ _id: booking._id, paymentStatus: { $in: ["PAID", "REFUND_PENDING"] } }, { $set: { paymentStatus: "REFUNDED" } })
      fresh = await Booking.findById(booking._id).lean()
    }
  }
  if (finalAccepted) await notify("ONLINE_PAYMENT", booking._id, "Verified online payment", booking.bookingReference)
  if (!finalAccepted || (refundedAmountInPaise && fresh.bookingStatus !== "CANCELLED")) {
    await notify("PAYMENT_REVIEW", booking._id, "Payment reconciliation required", booking.bookingReference)
  }
  return refreshBooking(fresh)
}

export async function verifyCheckout(account, input, provider = liveProvider, secret = keySecret()) {
  fields(input, ["bookingId", "orderId", "paymentId", "signature"])
  const bookingId = objectId(input.bookingId)
  const orderId = providerId(input.orderId, "order")
  const paymentId = providerId(input.paymentId, "pay")
  const booking = await findBooking(bookingId, account._id)
  check(booking.orderId === orderId && validSignature(orderId + "|" + paymentId, input.signature, secret), "Payment signature could not be verified.", 400)
  return publicBooking(await reconcilePayment(paymentId, { account, expectedOrderId: orderId, expectedBookingId: bookingId, provider }))
}
export async function handleWebhook(raw, signature, provider = liveProvider, secret = process.env.RAZORPAY_WEBHOOK_SECRET) {
  check(secret, "Payment webhook is unavailable.", 503)
  check(validSignature(raw, signature, secret), "Invalid webhook signature.", 401)
  let envelope
  try { envelope = JSON.parse(raw.toString("utf8")) } catch { check(false, "Invalid webhook payload.") }
  if (["payment.captured", "payment.failed", "refund.processed"].includes(envelope?.event)) {
    const paymentId = envelope.payload?.payment?.entity?.id ?? envelope.payload?.refund?.entity?.payment_id
    await reconcilePayment(paymentId, { provider })
  }
  return { received: true }
}

