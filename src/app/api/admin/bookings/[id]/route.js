import { body, endpoint, ok } from "@/lib/http"
import { fields } from "@/lib/validation"
import { adminBookingRecords } from "@/services/admin"
import { sessionAccount } from "@/services/auth"
import { findBooking, publicBooking, recordCounterPayment, recordCounterRefund, transitionBooking } from "@/services/booking"

export const runtime = "nodejs"
export const GET = endpoint(async (request, { id }) => {
  await sessionAccount(request, "admin")
  const [details] = await adminBookingRecords([await findBooking(id)])
  return ok(details)
})
export const PATCH = endpoint(async (request, { id }) => {
  const admin = await sessionAccount(request, "admin")
  const { action, reason } = fields(await body(request), ["action", "reason"])
  const booking = await findBooking(id)
  if (action === "RECORD_COUNTER") return ok(publicBooking(await recordCounterPayment(booking, admin._id)))
  if (action === "RECORD_COUNTER_REFUND") return ok(publicBooking(await recordCounterRefund(booking, admin._id)))
  const updated = await transitionBooking(booking, action, reason)
  return ok(publicBooking(updated))
})

