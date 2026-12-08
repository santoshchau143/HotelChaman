import { Booking, Enquiry, Guest, Payment } from "../models/index.js"
import { calendarDate, check, fields, hotelToday, string } from "../lib/validation.js"
import { limit, publicAccount } from "./auth.js"
import { bookingHistoryScope, hasBookingConfirmation, publicBooking } from "./booking.js"

const pageSize = 20
const order = { createdAt: -1, _id: -1 }
const awaitingPayment = ["UNPAID", "PENDING", "FAILED"]
const collectable = ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"]

export async function editGuestProfile(account, input) {
  fields(input, ["fullName"])
  const fullName = string(input.fullName, "full name", 2)
  await limit("guest-profile-edit", account._id, 20, 900)
  const updated = await Guest.findOneAndUpdate({
    _id: account._id, sessionVersion: account.sessionVersion, isActive: true
  }, { $set: { fullName } }, { returnDocument: "after" }).lean()
  check(updated, "Please sign in to continue.", 401)
  return publicAccount(updated)
}

export function bookingPaymentDetails(booking, records) {
  const matched = records.find(payment => String(payment.bookingId) === String(booking._id) &&
    (booking.paymentMethod === "RAZORPAY" ? payment.provider === "RAZORPAY" &&
      payment.providerPaymentId === booking.acceptedProviderPaymentId : payment.provider === "COUNTER"))
  const hadPayment = booking.paymentStatus === "PAID" || Boolean(booking.paidAt)
  const gross = matched?.amountInPaise ?? (hadPayment ? booking.totalAmountInPaise : 0)
  const paid = booking.paymentStatus === "REFUNDED" ? 0 : Math.max(0, gross - (matched?.refundedAmountInPaise ?? 0))
  return {
    method: booking.paymentMethod,
    channel: matched?.channel,
    status: booking.paymentStatus,
    paid,
    outstanding: collectable.includes(booking.bookingStatus) && awaitingPayment.includes(booking.paymentStatus)
      ? Math.max(0, booking.totalAmountInPaise - paid) : 0,
    date: booking.paidAt || matched?.paidAt,
    hasReceipt: booking.paymentStatus === "PAID"
  }
}

export async function guestProfile(account, bookingPage, enquiryPage, now = new Date()) {
  const today = calendarDate(hotelToday(now))
  const guestId = account._id
  const enquiryScope = { guestId }
  const skip = page => (page - 1) * pageSize
  const [bookings, enquiries, enquiryTotal] = await Promise.all([
    Booking.aggregate([
      { $match: { guestId, bookingStatus: { $ne: "ALLOCATING" }, ...bookingHistoryScope() } },
      { $set: { bookingStatus: { $cond: [
        { $and: [{ $eq: ["$bookingStatus", "PENDING_PAYMENT"] }, { $lte: ["$holdExpiresAt", now] }] },
        "EXPIRED", "$bookingStatus"
      ] } } },
      { $sort: order },
      { $facet: {
        items: [{ $skip: skip(bookingPage) }, { $limit: pageSize }],
        summary: [{ $group: {
          _id: null,
          total: { $sum: 1 },
          upcoming: { $sum: { $cond: [{ $and: [{ $eq: ["$bookingStatus", "CONFIRMED"] }, { $gte: ["$checkInDate", today] }] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ["$bookingStatus", "CHECKED_OUT"] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$bookingStatus", "CANCELLED"] }, 1, 0] } },
          pendingPayments: { $sum: { $cond: [{ $and: [{ $in: ["$bookingStatus", collectable] }, { $in: ["$paymentStatus", awaitingPayment] }] }, 1, 0] } }
        } }]
      } }
    ]),
    Enquiry.find(enquiryScope).sort(order).skip(skip(enquiryPage)).limit(pageSize)
      .select("enquiryReference serviceId eventDate eventTime numberOfGuests createdAt status").populate("serviceId", "name").lean(),
    Enquiry.countDocuments(enquiryScope)
  ])
  const { items = [], summary: [counts] = [] } = bookings[0] || {}
  const records = items.length ? await Payment.find({
    guestId, bookingId: { $in: items.map(booking => booking._id) }, status: "RECEIVED"
  }).select("bookingId provider providerPaymentId channel amountInPaise refundedAmountInPaise paidAt").lean() : []
  const summary = { total: 0, upcoming: 0, completed: 0, cancelled: 0, pendingPayments: 0 }
  for (const key of Object.keys(summary)) summary[key] = counts?.[key] ?? 0
  return {
    account: publicAccount(account),
    summary,
    bookings: { page: bookingPage, total: summary.total, limit: pageSize, items: items.map(booking => ({
      ...publicBooking(booking),
      hasConfirmation: hasBookingConfirmation(booking.bookingStatus),
      payment: bookingPaymentDetails(booking, records)
    })) },
    enquiries: { page: enquiryPage, total: enquiryTotal, limit: pageSize, items: enquiries.map(enquiry => ({
      reference: enquiry.enquiryReference, serviceName: enquiry.serviceId?.name,
      eventDate: enquiry.eventDate, eventTime: enquiry.eventTime, numberOfGuests: enquiry.numberOfGuests, date: enquiry.createdAt, status: enquiry.status
    })) }
  }
}
