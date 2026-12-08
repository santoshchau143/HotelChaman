import { endpoint } from "@/lib/http"
import { documentQuery, documentResponse } from "@/lib/receipt-response"
import { check } from "@/lib/validation"
import { sessionAccount } from "@/services/auth"
import { findBooking, hasBookingConfirmation } from "@/services/booking"
import { hotelSettings } from "@/services/admin"
import { receiptDetails, receiptPayment } from "@/services/receipt"

export const runtime = "nodejs"
export const GET = endpoint(async (request, { id }) => {
  const options = documentQuery(request)
  const { document } = options
  const guest = await sessionAccount(request, "guest", false)
  const admin = guest || document ? null : await sessionAccount(request, "admin", false)
  const account = guest ?? admin ?? await sessionAccount(request, "guest")
  const booking = await findBooking(id, admin ? undefined : account._id)
  if (document === "confirmation") check(hasBookingConfirmation(booking.bookingStatus), "Booking confirmation is unavailable.", 404)
  if (document === "receipt") check(booking.paymentStatus === "PAID", "Payment receipt is unavailable.", 404)
  const [settings, payment] = await Promise.all([hotelSettings(true), receiptPayment(booking)])
  return documentResponse(booking, receiptDetails(booking, settings?.hotelName, document, { settings, payment }), options)
})
