import { NextResponse } from "next/server"
import { endpoint, ok, query } from "@/lib/http"
import { check, fields } from "@/lib/validation"
import { sessionAccount } from "@/services/auth"
import { findBooking, hasBookingConfirmation } from "@/services/booking"
import { hotelSettings } from "@/services/admin"
import { receiptDetails, receiptPDF } from "@/services/receipt"

export const runtime = "nodejs"
export const GET = endpoint(async (request, { id }) => {
  const { format, document } = fields(query(request), ["format", "document"])
  check(format === undefined || format === "pdf", "Invalid document format.")
  check(document === undefined || ["confirmation", "receipt"].includes(document), "Invalid document type.")
  const admin = document ? null : await sessionAccount(request, "admin", false)
  const account = admin ?? await sessionAccount(request, "guest")
  const booking = await findBooking(id, admin ? undefined : account._id)
  if (document === "confirmation") check(hasBookingConfirmation(booking.bookingStatus), "Booking confirmation is unavailable.", 404)
  if (document === "receipt") check(booking.paymentStatus === "PAID", "Payment receipt is unavailable.", 404)
  const settings = await hotelSettings(true)
  const details = receiptDetails(booking, settings?.hotelName, document)
  if (format !== "pdf") return ok(details)
  return new NextResponse(await receiptPDF(details), {
    headers: {
      "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="' + booking.bookingReference + (document ? "-" + document : "") + '.pdf"'
    }
  })
})

