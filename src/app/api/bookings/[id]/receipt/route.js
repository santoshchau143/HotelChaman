import { NextResponse } from "next/server"
import { endpoint, ok, query } from "@/lib/http"
import { check, fields } from "@/lib/validation"
import { sessionAccount } from "@/services/auth"
import { findBooking } from "@/services/booking"
import { hotelSettings } from "@/services/admin"
import { receiptDetails, receiptPDF } from "@/services/receipt"

export const runtime = "nodejs"
export const GET = endpoint(async (request, { id }) => {
  const admin = await sessionAccount(request, "admin", false)
  const account = admin ?? await sessionAccount(request, "guest")
  const { format } = fields(query(request), ["format"])
  check(format === undefined || format === "pdf", "Invalid document format.")
  const booking = await findBooking(id, admin ? undefined : account._id)
  const settings = await hotelSettings(true)
  const details = receiptDetails(booking, settings?.hotelName)
  if (format !== "pdf") return ok(details)
  return new NextResponse(await receiptPDF(details), {
    headers: {
      "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="' + booking.bookingReference + '.pdf"'
    }
  })
})

