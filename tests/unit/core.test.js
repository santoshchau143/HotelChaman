import test from "node:test"
import assert from "node:assert/strict"
import bcrypt from "bcryptjs"
import { createHmac, randomBytes } from "node:crypto"
import { assertTestUri } from "../../src/lib/db.js"
import { emailAddress, phoneNumber, passwordInput, hotelToday, stay, price, overlaps, imagePath } from "../../src/lib/validation.js"
import { signSession, verifySession } from "../../src/services/auth.js"
import { transitions } from "../../src/services/booking.js"
import { razorpayReady, validSignature } from "../../src/services/razorpay.js"
import { receiptDetails, receiptPDF } from "../../src/services/receipt.js"

test("production checkout accepts complete Razorpay Test Mode configuration only", () => {
  const previous = { ...process.env }
  const keys = ["NODE_ENV", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"]
  try {
    process.env.NODE_ENV = "production"
    process.env.RAZORPAY_KEY_SECRET = "fixture"
    process.env.RAZORPAY_WEBHOOK_SECRET = "fixture"
    process.env.RAZORPAY_KEY_ID = "rzp_" + "live_fixture"
    assert.equal(razorpayReady(), false)
    process.env.RAZORPAY_KEY_ID = "fixture"
    assert.equal(razorpayReady(), false)
    process.env.RAZORPAY_KEY_ID = "rzp_test_fixture"
    assert.equal(razorpayReady(), true)
    delete process.env.RAZORPAY_WEBHOOK_SECRET
    assert.equal(razorpayReady(), false)
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
  }
})

test("mixed-script receipts embed both fonts and use the hotel's calendar for the issue date", async ({ mock }) => {
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-06T20:00:00Z") })
  const booking = {
    bookingReference: "CH-UNICODE-FIXTURE", guestName: "श्रद्धा श्रीवास्तव — Zoë Niño Łódź",
    roomPriceSnapshot: { roomType: "AC", roomNumber: "101", priceInPaise: 59900 },
    checkInDate: "2027-02-14", checkOutDate: "2027-02-16", numberOfNights: 2,
    numberOfGuests: 2, taxInPaise: 0, totalAmountInPaise: 119800,
    paymentMethod: "PAY_AT_COUNTER", bookingStatus: "CONFIRMED"
  }
  for (const [paymentStatus, title] of [["UNPAID", "Booking Confirmation — Payment Due"], ["PAID", "Payment Receipt — Paid"]]) {
    const details = receiptDetails({ ...booking, paymentStatus })
    assert.equal(details.title, title)
    assert.equal(Object.fromEntries(details.rows).Issued, "7 Dec 2026")
    assert.equal(Object.fromEntries(details.rows)["Check-in"], "14 Feb 2027")
    const pdf = (await receiptPDF(details)).toString("latin1")
    assert.match(pdf, /^%PDF-/)
    assert.match(pdf, /\/BaseFont \/[A-Z]+\+TiroDevaHindi-Regular/)
    assert.match(pdf, /\/BaseFont \/[A-Z]+\+NotoSans-Regular/)
  }
})

test("Indian number, email and password normalization", async () => {
  assert.equal(phoneNumber("09876543210"), "+919876543210")
  assert.equal(phoneNumber("+91 98765-43210"), "+919876543210")
  for (const invalid of [null, "", 9876543210, "5823456789", "+1 9876543210"]) assert.throws(() => phoneNumber(invalid))
  assert.equal(emailAddress(" Admin@Example.Test "), "admin@example.test")
  assert.throws(() => emailAddress("admin@example"))
  assert.throws(() => passwordInput("weak"))
  assert.throws(() => passwordInput("LongSecure123" + "₹".repeat(25)))
  const valid = passwordInput("LongSecure123!")
  const digest = await bcrypt.hash(valid, 4)
  assert.ok(await bcrypt.compare(valid, digest))
  assert.equal(await bcrypt.compare("WrongSecure123!", digest), false)
})
test("JWT claims, tamper rejection and guest/admin separation", () => {
  process.env.JWT_SECRET = randomBytes(48).toString("hex")
  const account = { _id: "a".repeat(24), sessionVersion: 2 }
  const jwt = signSession("guest", account)
  assert.equal(verifySession("guest", jwt).version, 2)
  assert.equal(verifySession("admin", jwt), null)
  const [head, body, sig] = jwt.split(".")
  const altered = (sig[0] === "A" ? "B" : "A") + sig.slice(1)
  assert.equal(verifySession("guest", [head, body, altered].join(".")), null)
})
test("hotel dates, checkout boundary, paise and tax", () => {
  const now = new Date("2026-01-11T19:00:00Z")
  assert.equal(hotelToday(now), "2026-01-12")
  const dates = { checkInDate: "2026-01-12", checkOutDate: "2026-01-15", numberOfGuests: "2" }
  const range = stay(dates, now)
  assert.equal(range.numberOfNights, 3)
  assert.equal(overlaps(range, stay({ ...dates, checkInDate: "2026-01-15", checkOutDate: "2026-01-16" }, now)), false)
  assert.equal(overlaps(range, stay({ ...dates, checkInDate: "2026-01-14", checkOutDate: "2026-01-16" }, now)), true)
  for (const change of [{ checkInDate: "2026-01-11" }, { checkOutDate: "2026-01-12" }, { checkOutDate: "2026-02-30" }, { numberOfGuests: 0 }]) {
    assert.throws(() => stay({ ...dates, ...change }, now))
  }
  assert.deepEqual(price(3, 59900), { subtotal: 179700, taxInPaise: 0, totalAmountInPaise: 179700 })
  assert.equal(price(3, 59900, 500).taxInPaise, 8985)
  assert.throws(() => price(2, -1))
})
test("terminal states, raw webhook signing and guards", () => {
  assert.equal(transitions.CANCELLED, undefined)
  assert.equal(transitions.CHECKED_OUT, undefined)
  assert.deepEqual(transitions.CHECKED_IN, ["CHECKED_OUT"])
  const payload = Buffer.from('{"event":"payment.captured"}')
  const signature = createHmac("sha256", "test-secret").update(payload).digest("hex")
  assert.ok(validSignature(payload, signature, "test-secret"))
  assert.equal(validSignature(Buffer.concat([payload, Buffer.from(" ")]), signature, "test-secret"), false)
  assert.equal(validSignature(payload, "not-a-signature", "test-secret"), false)
  assert.throws(() => assertTestUri("mongodb://localhost:27017/grand_hotel_chaman"))
  assert.throws(() => assertTestUri("mongodb+srv://example/grand_hotel_chaman_test"))
  assert.throws(() => imagePath("/images/rooms/../../.env.local"))
})

