import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { spawn } from "node:child_process"
import { setTimeout } from "node:timers/promises"
import mongoose from "mongoose"
import { connectDB } from "../src/lib/db.js"
import { hotelToday } from "../src/lib/validation.js"
import { saveRoom } from "../src/services/admin.js"
import { setupAdmin, setupDatabase, seedServices } from "../src/services/setup.js"
import { isolatedTestEnvironment } from "../tests/support/isolated-db.js"

const site = "http://127.0.0.1:3202"
const smokeAdmin = { ADMIN_NAME: "Smoke Admin", ADMIN_EMAIL: "smoke-admin@example.test",
  ADMIN_PHONE: "9801111222", ADMIN_PASSWORD: "SmokeAdmin123!" }
const guestFixture = { fullName: "श्रद्धा श्रीवास्तव Zoë Niño Łódź Alexander Sebastian Synthetic Receipt Layout Fixture", phone: "9801111224", password: "SmokeGuest123!", confirmPassword: "SmokeGuest123!" }
Object.assign(process.env, isolatedTestEnvironment("smoke", site))
try {
  await connectDB()
  await setupDatabase()
  await setupAdmin(smokeAdmin)
  await seedServices()
  await saveRoom({ roomNumber: "101", roomType: "AC", title: "Production smoke fixture",
    description: "Isolated smoke inventory", priceInPaise: 59900, capacity: 2 })
} finally {
  await mongoose.disconnect()
}
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3202"], {
  stdio: "inherit", env: { ...process.env, NODE_ENV: "production", CHAMAN_E2E_DIST_DIR: "" }
})
const exited = new Promise(resolve => child.once("exit", resolve))
try {
  let services
  for (let retry = 0; retry < 40 && child.exitCode === null; retry++) {
    try {
      services = await fetch(site + "/api/services", { signal: AbortSignal.timeout(2500) })
      if (services.ok) break
    } catch { /* Wait for the isolated process to listen. */ }
    await setTimeout(500)
  }
  assert.equal(services?.status, 200)
  assert.equal((await services.json()).data.length, 6)
  const home = await fetch(site)
  assert.equal(home.status, 200)
  assert.match(await home.text(), /The Grand Hotel Chaman/)
  const publicRooms = await fetch(site + "/api/rooms").then(result => result.json())
  assert.deepEqual(publicRooms.data.map(room => room.title), ["Production smoke fixture"])
  const login = await fetch(site + "/admin/login")
  assert.equal(login.status, 200)
  assert.match(await login.text(), /method="post"/)
  const dashboard = await fetch(site + "/api/admin/dashboard")
  assert.equal(dashboard.status, 401)
  assert.match(dashboard.headers.get("cache-control"), /no-store/)
  const auth = await fetch(site + "/api/auth/admin/login", { method: "POST",
    headers: { Origin: site, "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: smokeAdmin.ADMIN_EMAIL, password: smokeAdmin.ADMIN_PASSWORD }) })
  assert.equal(auth.status, 200)
  const cookie = auth.headers.get("set-cookie") || ""
  assert.ok(cookie.includes("Secure") && cookie.includes("HttpOnly") && cookie.includes("SameSite=lax"), "Expected production cookie flags")
  const authenticated = await fetch(site + "/api/admin/dashboard", { headers: { Cookie: cookie.split(";")[0] } })
  assert.equal(authenticated.status, 200)
  const headers = { Origin: site, "Content-Type": "application/json" }
  const guest = await fetch(site + "/api/auth/guest/register", {
    method: "POST", headers,
    body: JSON.stringify(guestFixture)
  })
  assert.equal(guest.status, 201)
  const registered = (await guest.json()).data
  assert.equal(registered.verification, undefined)
  assert.equal(registered.phoneVerifiedAt, undefined)
  const recoveryChallenge = "a".repeat(64)
  for (const [step, data] of [
    ["request", { accountType: "guest", identifier: guestFixture.phone }],
    ["verify", { challengeId: recoveryChallenge, code: "000000" }],
    ["reset", { challengeId: recoveryChallenge, grant: "b".repeat(64), password: guestFixture.password, confirmPassword: guestFixture.password }]
  ]) {
    const recovery = await fetch(site + "/api/auth/recovery/" + step, { method: "POST", headers, body: JSON.stringify(data) })
    assert.equal(recovery.status, 503)
    assert.equal((await recovery.json()).code, "OTP_UNAVAILABLE")
  }
  const day = offset => new Date(Date.parse(hotelToday()) + offset * 86400000).toISOString().slice(0, 10)
  const dates = { roomType: "AC", numberOfGuests: 2, checkInDate: day(2), checkOutDate: day(3) }
  const availability = await fetch(site + "/api/rooms/availability?" + new URLSearchParams(dates))
  assert.equal(availability.status, 200)
  const { data: rooms } = await availability.json()
  assert.deepEqual(rooms.map(room => room.roomNumber), ["101"])
  const bookingData = { ...dates, roomId: rooms[0]._id, roomNumber: rooms[0].roomNumber, paymentMethod: "PAY_AT_COUNTER",
    idempotencyKey: "production-smoke-new-booking", expectedTotalAmountInPaise: rooms[0].totalAmountInPaise }
  const guestAuth = await fetch(site + "/api/auth/guest/login", { method: "POST", headers,
    body: JSON.stringify({ identifier: guestFixture.phone, password: guestFixture.password }) })
  assert.equal(guestAuth.status, 200)
  assert.equal((await guestAuth.json()).data.phoneVerifiedAt, undefined)
  const guestHeaders = { ...headers, Cookie: guestAuth.headers.get("set-cookie").split(";")[0] }
  const booked = await fetch(site + "/api/bookings", {
    method: "POST", headers: guestHeaders,
    body: JSON.stringify(bookingData)
  })
  assert.equal(booked.status, 201)
  const { data: booking } = await booked.json()
  assert.equal(booking.roomId, rooms[0]._id)
  assert.equal(booking.roomPriceSnapshot.roomNumber, "101")
  assert.equal(booking.guestMobile, undefined)
  const adminHeaders = { ...headers, Cookie: cookie.split(";")[0] }
  const adminBooking = site + "/api/admin/bookings/" + booking._id
  const adminDocument = adminBooking + "/receipt"
  assert.equal((await fetch(adminDocument + "?format=pdf")).status, 401)
  assert.equal((await fetch(adminDocument + "?format=pdf", { headers: guestHeaders })).status, 401)
  const adminBookingResponse = await fetch(adminBooking, { headers: adminHeaders })
  assert.equal(adminBookingResponse.status, 200)
  assert.equal((await adminBookingResponse.json()).data.guestMobile, "+919801111224")
  const adminConfirmation = await fetch(adminDocument, { headers: adminHeaders })
  assert.equal(adminConfirmation.status, 200)
  assert.match((await adminConfirmation.json()).data.title, /Payment Due/)
  assert.equal((await fetch(adminDocument + "?document=receipt", { headers: adminHeaders })).status, 404)
  const profilePath = site + "/api/auth/guest/profile"
  const privateProfile = await fetch(profilePath, { headers: guestHeaders })
  assert.equal(privateProfile.status, 200)
  assert.match(privateProfile.headers.get("cache-control"), /private, no-store/)
  const { data: profile } = await privateProfile.json()
  assert.equal(profile.account._id, registered._id)
  assert.deepEqual(profile.summary, { total: 1, upcoming: 1, completed: 0, cancelled: 0, pendingPayments: 1 })
  assert.equal(profile.bookings.items[0]._id, booking._id)
  assert.equal(profile.bookings.items[0].roomPriceSnapshot.roomNumber, "101")
  assert.equal(profile.bookings.items[0].guestMobile, undefined)
  assert.equal(profile.bookings.items[0].payment.paid, 0)
  assert.equal(profile.bookings.items[0].payment.outstanding, 59900)
  assert.deepEqual(profile.enquiries.items, [])
  const profilePage = await fetch(site + "/profile", { headers: guestHeaders })
  assert.equal(profilePage.status, 200)
  assert.match(profilePage.headers.get("cache-control"), /private.*no-store/)
  const confirmation = site + "/api/bookings/" + booking._id + "/receipt?format=pdf&document=confirmation"
  const confirmed = await fetch(confirmation, { headers: guestHeaders })
  assert.equal(confirmed.status, 200)
  assert.match(confirmed.headers.get("content-disposition"), /-confirmation\.pdf/)
  assert.equal((await fetch(confirmation.replace("confirmation", "receipt"), { headers: guestHeaders })).status, 404)
  const image = await fetch(site + "/_next/image?url=%2Fimages%2Flogo%2Fcrest.jpeg&w=96&q=75")
  assert.equal(image.status, 200)
  assert.match(image.headers.get("content-type"), /^image\//)
  assert.equal(booking.paymentStatus, "UNPAID")
  const collected = await fetch(site + "/api/admin/bookings/" + booking._id, { method: "PATCH",
    headers: { ...headers, Cookie: cookie.split(";")[0] }, body: JSON.stringify({ action: "RECORD_COUNTER" }) })
  assert.equal(collected.status, 200)
  assert.equal((await collected.json()).data.paymentStatus, "PAID")
  const document = site + "/api/bookings/" + booking._id + "/receipt?format=pdf"
  assert.equal((await fetch(document)).status, 401)
  const receipt = await fetch(document, { headers: guestHeaders })
  assert.equal(receipt.status, 200)
  assert.match(receipt.headers.get("content-type"), /^application\/pdf/)
  const pdf = Buffer.from(await receipt.arrayBuffer())
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-")
  assert.ok(pdf.length > 10000)
  const adminReceipt = await fetch(adminDocument, { headers: adminHeaders })
  assert.equal(adminReceipt.status, 200)
  assert.match(adminReceipt.headers.get("cache-control"), /private, no-store/)
  const { data: details } = await adminReceipt.json()
  const rows = Object.fromEntries(details.rows)
  assert.equal(rows["Registered mobile"], "+919801111224")
  assert.equal(rows["Receipt number"], "RC-" + booking.bookingReference)
  assert.equal(rows["Check-in time"], "From 12:00 PM IST")
  assert.equal(rows["Check-out time"], "By 11:00 AM IST")
  assert.equal(rows["Amount paid"], "₹599")
  assert.equal(rows["Outstanding amount"], "₹0")
  assert.match(details.title, /Paid/)
  const adminPDF = await fetch(adminDocument + "?format=pdf&document=receipt", { headers: adminHeaders })
  assert.equal(adminPDF.status, 200)
  const adminPDFBytes = Buffer.from(await adminPDF.arrayBuffer())
  assert.equal(adminPDFBytes.subarray(0, 5).toString(), "%PDF-")
  if (process.env.CHAMAN_TEST_ARTIFACTS) {
    const destination = join(process.env.CHAMAN_TEST_ARTIFACTS, "pdf")
    await mkdir(destination, { recursive: true })
    await writeFile(join(destination, "sanitized-admin-receipt.pdf"), adminPDFBytes)
    await writeFile(join(destination, "sanitized-guest-confirmation.pdf"), Buffer.from(await confirmed.arrayBuffer()))
  }
  const signOut = await fetch(site + "/api/auth/guest/logout", { method: "POST", headers: guestHeaders })
  assert.equal(signOut.status, 200)
  assert.match(signOut.headers.get("set-cookie"), /^chaman_guest=;.*Max-Age=0/)
  assert.equal((await fetch(profilePath, { headers: guestHeaders })).status, 401)
  assert.equal((await fetch(site + "/api/admin/dashboard", { headers: { Cookie: cookie.split(";")[0] } })).status, 200)
  console.log("Production smoke PASS: public site, image optimization, secure cookies, independent admin session, guest profile, counter booking and payment, protected PDFs, unavailable SMS recovery, and guest session revocation.")
} finally {
  if (child.exitCode === null) child.kill()
  await exited
}

