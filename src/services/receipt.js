import PDFDocument from "pdfkit"
import { join } from "node:path"
import { HOTEL_NAME, currency } from "../config/hotel.js"
import { hotelToday } from "../lib/validation.js"

export const dateLabel = value => {
  if (!value) return ""
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value))
}
export function receiptDetails(booking, hotelName = HOTEL_NAME, document) {
  const paid = booking.paymentStatus === "PAID"
  const confirmed = ["CONFIRMED", "CHECKED_IN"].includes(booking.bookingStatus)
  const title = document === "confirmation" ? (paid ? "Booking Confirmation" : "Booking Confirmation — Payment Due")
    : paid ? "Payment Receipt — Paid" : confirmed && booking.paymentStatus === "UNPAID"
      ? "Booking Confirmation — Payment Due" : "Booking and Payment Statement"
  const roomType = booking.roomPriceSnapshot.roomType || booking.requestedRoomType
  const category = { AC: "AC", NON_AC: "Non-AC" }[roomType] || booking.roomPriceSnapshot.title
  const rows = [
    ["Booking reference", booking.bookingReference],
    ["Guest", booking.guestName],
    ["Room category", category],
    ["Room number", booking.roomPriceSnapshot.roomNumber],
    ["Check-in", dateLabel(booking.checkInDate)],
    ["Check-out", dateLabel(booking.checkOutDate)],
    ["Nights / guests", booking.numberOfNights + " / " + booking.numberOfGuests],
    ["Nightly rate", currency(booking.roomPriceSnapshot.priceInPaise)],
    ["Tax", currency(booking.taxInPaise)],
    ["Total", currency(booking.totalAmountInPaise)],
    ["Payment method", booking.paymentMethod === "RAZORPAY" ? "Razorpay" : "Pay at Counter"],
    ["Payment status", booking.paymentStatus.replaceAll("_", " ")],
    ["Booking status", booking.bookingStatus.replaceAll("_", " ")],
    ["Issued", dateLabel(hotelToday())]
  ]
  return { hotelName, title, rows }
}
const receiptFonts = {
  latin: "NotoSans-Regular.ttf",
  devanagari: "TiroDevanagariHindi-Regular.ttf"
}
const graphemes = new Intl.Segmenter("und", { granularity: "grapheme" })

function textRuns(pdf, value) {
  const runs = []
  for (const { segment } of graphemes.segment(value)) {
    const font = /\p{Script=Devanagari}/u.test(segment) ? "devanagari" : "latin"
    const previous = runs.at(-1)
    if (previous?.font === font) previous.value += segment
    else runs.push({ font, value: segment })
  }
  return runs.map(run => ({ ...run, width: pdf.font(run.font).widthOfString(run.value) }))
}

function wrappedLines(pdf, raw, width) {
  const lines = []
  let line = ""
  const fits = value => textRuns(pdf, value).reduce((total, run) => total + run.width, 0) <= width
  for (const word of String(raw).normalize("NFC").trim().split(/\s+/u)) {
    const joined = line ? line + " " + word : word
    if (fits(joined)) {
      line = joined
      continue
    }
    if (line) lines.push(textRuns(pdf, line))
    line = ""
    for (const { segment } of graphemes.segment(word)) {
      if (line && !fits(line + segment)) {
        lines.push(textRuns(pdf, line))
        line = ""
      }
      line += segment
    }
  }
  if (line || lines.length === 0) lines.push(textRuns(pdf, line))
  return lines
}

function drawLines(pdf, lines, x, y, lineHeight) {
  for (const [index, runs] of lines.entries()) {
    let offset = x
    for (const run of runs) {
      pdf.font(run.font).text(run.value, offset, y + index * lineHeight, { lineBreak: false })
      offset += run.width
    }
  }
}

export async function receiptPDF(details) {
  const pdf = new PDFDocument({ size: "A4", margin: 56, info: { Title: details.title } })
  const chunks = []
  const ready = new Promise((resolve, reject) => {
    pdf.on("data", chunk => chunks.push(chunk))
    pdf.on("end", () => resolve(Buffer.concat(chunks)))
    pdf.on("error", reject)
  })
  for (const [name, file] of Object.entries(receiptFonts)) {
    pdf.registerFont(name, join(process.cwd(), "src/assets/receipt", file))
  }
  pdf.image(join(process.cwd(), "public/images/logo/crest.jpeg"), 56, 48, { fit: [48, 48] })
  pdf.fontSize(22).fillColor("#111111")
  const hotelLines = wrappedLines(pdf, details.hotelName, 423)
  drawLines(pdf, hotelLines, 116, 61, 27)
  const titleY = Math.max(128, 61 + hotelLines.length * 27 + 18)
  pdf.font("Helvetica-Bold").fontSize(16).text(details.title, 56, titleY, { width: 483 })
  let y = pdf.y + 20
  for (const [key, rawValue] of details.rows) {
    const lineHeight = 15
    pdf.fontSize(10)
    const lines = wrappedLines(pdf, rawValue, 334)
    const height = Math.max(29, lines.length * lineHeight + 15)
    if (y + height > pdf.page.height - 56) {
      pdf.addPage()
      y = 56
    }
    pdf.font("Helvetica-Bold").fillColor("#444444").text(key, 56, y, { width: 140 })
    pdf.fillColor("#111111")
    drawLines(pdf, lines, 205, y, lineHeight)
    pdf.moveTo(56, y + height - 7).lineTo(539, y + height - 7).strokeColor("#E1DACB").stroke()
    y += height
  }
  pdf.end()
  return ready
}

