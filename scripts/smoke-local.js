import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { setTimeout } from "node:timers/promises"
import mongoose from "mongoose"
import { connectDB } from "../src/lib/db.js"
import { hotelToday } from "../src/lib/validation.js"
import { saveRoom } from "../src/services/admin.js"
import { registerGuest } from "../src/services/auth.js"
import { requestOtp, verifyOtp } from "../src/services/otp.js"
import { setupAdmin, setupDatabase, seedDemo, seedProvisionalRooms, seedServices } from "../src/services/setup.js"
import { isolatedTestEnvironment } from "../tests/support/isolated-db.js"
import { mockVerify, testCode } from "../tests/support/mock-verify.js"

const site = "http://127.0.0.1:3202"
const smokeAdmin = { ADMIN_NAME: "Smoke Admin", ADMIN_EMAIL: "smoke-admin@example.test",
  ADMIN_PHONE: "9801111222", ADMIN_PASSWORD: "SmokeAdmin123!" }
const verifiedFixture = { fullName: "श्रद्धा Zoë Fixture", phone: "9801111224", password: "SmokeGuest123!", confirmPassword: "SmokeGuest123!", smsConsent: true }
Object.assign(process.env, isolatedTestEnvironment("smoke", site))
try {
  await connectDB()
  await setupDatabase()
  await setupAdmin(smokeAdmin)
  await seedServices()
  await seedDemo()
  await seedProvisionalRooms()
  await saveRoom({ roomNumber: "SMOKE-101", roomType: "AC", title: "Production smoke fixture",
    description: "Isolated smoke inventory", priceInPaise: 59900, capacity: 2 })
  const account = await registerGuest(verifiedFixture, "production-smoke-fixture")
  const delivery = mockVerify()
  const challenge = await requestOtp({}, "production-smoke-fixture", account, delivery)
  assert.equal((await verifyOtp({ challengeId: challenge.challengeId, code: testCode }, "production-smoke-fixture", account, delivery)).verified, true)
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
    body: JSON.stringify({ ...verifiedFixture, phone: "9801111223" })
  })
  assert.equal(guest.status, 201)
  assert.equal((await guest.json()).data.verification.error, "OTP_UNAVAILABLE")
  const day = offset => new Date(Date.parse(hotelToday()) + offset * 86400000).toISOString().slice(0, 10)
  const bookingData = { roomType: "AC", numberOfGuests: 2, paymentMethod: "PAY_AT_COUNTER",
    idempotencyKey: "production-smoke-new-booking", checkInDate: day(2), checkOutDate: day(3), maxTotalAmountInPaise: 59900 }
  const blocked = await fetch(site + "/api/bookings", { method: "POST",
    headers: { ...headers, Cookie: guest.headers.get("set-cookie").split(";")[0] }, body: JSON.stringify(bookingData) })
  assert.equal(blocked.status, 403)
  assert.equal((await blocked.json()).code, "PHONE_REQUIRED")
  const guestAuth = await fetch(site + "/api/auth/guest/login", { method: "POST", headers,
    body: JSON.stringify({ identifier: verifiedFixture.phone, password: verifiedFixture.password }) })
  assert.equal(guestAuth.status, 200)
  const guestHeaders = { ...headers, Cookie: guestAuth.headers.get("set-cookie").split(";")[0] }
  const booked = await fetch(site + "/api/bookings", {
    method: "POST", headers: guestHeaders,
    body: JSON.stringify(bookingData)
  })
  assert.equal(booked.status, 201)
  const { data: booking } = await booked.json()
  assert.equal(booking.paymentStatus, "UNPAID")
  const document = site + "/api/bookings/" + booking._id + "/receipt?format=pdf"
  assert.equal((await fetch(document)).status, 401)
  const receipt = await fetch(document, { headers: guestHeaders })
  assert.equal(receipt.status, 200)
  assert.match(receipt.headers.get("content-type"), /^application\/pdf/)
  const pdf = Buffer.from(await receipt.arrayBuffer())
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-")
  assert.ok(pdf.length > 10000)
  console.log("Production smoke PASS: public site, admin protection, secure cookies, registration, unavailable SMS, blocked unverified booking, verified counter booking and protected PDF.")
} finally {
  if (child.exitCode === null) child.kill()
  await exited
}

