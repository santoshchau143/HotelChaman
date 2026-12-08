import { body, clientKey, endpoint, ok, query } from "@/lib/http"
import { check, fields, integer } from "@/lib/validation"
import { Booking } from "@/models"
import { limit, sessionAccount } from "@/services/auth"
import { bookingHistoryScope, createBooking, createCategoryBooking, publicBooking, refreshBooking } from "@/services/booking"
import { razorpayReady } from "@/services/razorpay"

export const runtime = "nodejs"
export const GET = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  const { page: pageInput } = fields(query(request), ["page"])
  const page = pageInput ? integer(pageInput, "page", 1, 100000) : 1
  const filter = { guestId: account._id, ...bookingHistoryScope() }
  const [records, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20).lean(),
    Booking.countDocuments(filter)
  ])
  return ok({ items: (await Promise.all(records.map(refreshBooking))).map(publicBooking), total, page, limit: 20 })
})
export const POST = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  await limit("booking-source", clientKey(request), 90, 900)
  await limit("booking-account", account._id, 20, 900)
  const input = await body(request)
  if (input?.paymentMethod === "RAZORPAY") check(razorpayReady(), "Online payments are temporarily unavailable. Choose Pay at Counter.", 503)
  const booking = input?.roomType && !Object.hasOwn(input, "roomId")
    ? await createCategoryBooking(account, input) : await createBooking(account, input)
  return ok(publicBooking(booking), 201)
})

