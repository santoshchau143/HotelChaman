import { NextResponse } from "next/server"
import { ok, query } from "./http"
import { check, fields } from "./validation"
import { receiptPDF } from "@/services/receipt"

export function documentQuery(request) {
  const { format, document } = fields(query(request), ["format", "document"])
  check(format === undefined || format === "pdf", "Invalid document format.")
  check(document === undefined || ["confirmation", "receipt"].includes(document), "Invalid document type.")
  return { format, document }
}

export async function documentResponse(booking, details, { format, document }) {
  if (format !== "pdf") return ok(details)
  return new NextResponse(await receiptPDF(details), {
    headers: {
      "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="' + booking.bookingReference + (document ? "-" + document : "") + '.pdf"'
    }
  })
}
