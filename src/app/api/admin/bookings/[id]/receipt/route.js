import { endpoint } from "@/lib/http"
import { documentQuery, documentResponse } from "@/lib/receipt-response"
import { check } from "@/lib/validation"
import { adminBookingRecords, hotelSettings } from "@/services/admin"
import { sessionAccount } from "@/services/auth"
import { findBooking, hasBookingConfirmation } from "@/services/booking"
import { receiptDetails, receiptPayment } from "@/services/receipt"

export const runtime = "nodejs"
export const GET = endpoint(async (request, { id }) => {
  await sessionAccount(request, "admin")
  const options = documentQuery(request)
  const { document } = options
  const booking = await findBooking(id)
  if (document === "confirmation") check(hasBookingConfirmation(booking.bookingStatus), "Booking confirmation is unavailable.", 404)
  if (document === "receipt") check(booking.paymentStatus === "PAID", "Payment receipt is unavailable.", 404)
  const [[{ guestMobile }], settings, payment] = await Promise.all([
    adminBookingRecords([booking]),
    hotelSettings(true),
    receiptPayment(booking)
  ])
  const details = receiptDetails(booking, settings?.hotelName, document, { guestMobile, settings, payment })
  return documentResponse(booking, details, options)
})
