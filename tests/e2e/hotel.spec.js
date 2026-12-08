import { expect, test } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { mkdir } from "node:fs/promises"
import { hotelToday } from "../../src/lib/validation.js"
import { testCode } from "../support/mock-verify.js"

const future = days => new Date(Date.parse(hotelToday() + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10)
const origin = "http://127.0.0.1:3101"
const password = "BrowserGuest123!"
const artifacts = process.env.CHAMAN_TEST_ARTIFACTS || "artifacts/phase-4"
async function capture(page, name, width = 1440) {
  await page.setViewportSize({ width, height: 940 })
  await page.screenshot({ path: artifacts + "/screenshots/" + name + ".png", caret: "initial", animations: "disabled" })
}
async function savePDF(page, name) {
  await mkdir(artifacts + "/pdf", { recursive: true })
  const [file] = await Promise.all([
    page.waitForEvent("download"), page.getByRole("link", { name: "Download PDF" }).click()
  ])
  expect(file.suggestedFilename()).toMatch(/\.pdf$/i)
  await file.saveAs(artifacts + "/pdf/" + name + ".pdf")
}

async function register(page, phone = "9801111122") {
  await page.getByRole("link", { name: "Register", exact: true }).click()
  await page.locator('input[name="fullName"]').fill("Browser Test Guest")
  await page.locator('input[name="phone"]').fill(phone)
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole("button", { name: "Show password", exact: true }).click()
  await expect(page.locator('input[name="password"]')).toHaveAttribute("type", "text")
  await page.getByRole("button", { name: "Hide password", exact: true }).click()
  await page.locator('input[name="confirmPassword"]').fill(password)
  await page.getByRole("checkbox", { name: "I accept the hotel policies." }).check()
  await page.getByRole("button", { name: "Register", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Stay summary" })).toBeVisible()
  const { data: account } = await (await page.request.get("/api/auth/guest/me")).json()
  expect(account.phoneVerifiedAt).toBeUndefined()
}
async function adminLogin(page, identifier) {
  await page.goto("/admin/login")
  await page.locator('input[name="identifier"]').fill(identifier)
  await page.locator('input[name="password"]').fill("BrowserAdmin123!")
  await page.getByRole("button", { name: "Sign In", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible()
}
async function availability(page, start) {
  await page.goto("/booking")
  await page.getByLabel("Check-in", { exact: true }).fill(future(start))
  await page.getByLabel("Check-out", { exact: true }).fill(future(start + 1))
  await page.getByLabel("Room Category", { exact: true }).selectOption("AC")
  await page.getByRole("button", { name: "Search Availability", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Available rooms" })).toBeVisible()
  await expect(page.getByText("10 rooms available for your dates")).toBeVisible()
  if (start === 4) await capture(page, "availability")
  await page.getByRole("button", { name: "Select Room" }).first().click()
  const checkout = page.getByRole("button", { name: "Continue to Checkout" })
  await expect(checkout).toBeDisabled()
  const room = page.getByRole("radio", { name: /^Room / }).first()
  const roomId = await room.getAttribute("value")
  await room.check()
  if (start === 4) {
    await room.evaluate(input => input.scrollIntoView({ block: "center" }))
    await capture(page, "ac-room-selection")
  }
  await expect(checkout).toBeEnabled()
  await checkout.click()
  await page.waitForURL("**/checkout?*")
  expect(new URL(page.url()).searchParams.get("roomId")).toBe(roomId)
  return roomId
}
const nav = (page, label) => page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: label })

async function checkLayouts(page, label) {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth), label + " at " + width).toBeLessThanOrEqual(width)
  }
}
async function revealImages(page, selector) {
  const scrollPosition = await page.evaluate(() => window.scrollY)
  for (const image of await page.locator(selector).all()) await image.scrollIntoViewIfNeeded()
  await page.evaluate(scrollY => window.scrollTo({ top: scrollY, behavior: "instant" }), scrollPosition)
}

function observeBrowser(page) {
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()) })
  page.on("requestfailed", request => {
    if (!request.failure()?.errorText.includes("ERR_ABORTED")) errors.push(request.url())
  })
  page.on("response", response => {
    if (response.status() >= 400 && response.url().startsWith(origin)) errors.push(response.url() + " " + response.status())
  })
  return errors
}

test("public content, navigation, image loading and nine responsive widths", async ({ page }) => {
  const failures = observeBrowser(page)
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1, name: "The Grand Hotel Chaman" })).toBeVisible()
  await capture(page, "homepage-desktop")
  await capture(page, "homepage-mobile", 375)
  await expect(page.getByRole("heading", { name: "AC Room", exact: true })).toBeVisible()
  for (const service of ["Restaurant", "Birthday Party", "Engagement", "Conference Hall", "Reception", "Marriage Party"]) {
    await expect(page.getByRole("heading", { name: service, exact: true })).toBeVisible()
  }
  for (const width of [320, 375, 390, 425, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 920 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 375, height: 900 })
  await page.keyboard.press("Tab")
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused()
  await page.getByRole("button", { name: "Open menu" }).click()
  const menu = page.getByRole("navigation", { name: "Main navigation" })
  await expect(menu.getByRole("link", { name: "Admin Login" })).toBeVisible()
  await menu.getByRole("link", { name: "About", exact: true }).focus()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused()
  await capture(page, "after-mobile-menu", 375)
  await page.getByRole("button", { name: "Open menu" }).click()
  await menu.getByRole("link", { name: "Gallery" }).click()
  await expect(page.getByRole("heading", { name: "The hotel in pictures" })).toBeVisible()
  await revealImages(page, "main img")
  await expect.poll(() => page.locator("main img").evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0 && image.alt))).toBe(true)
  await page.getByRole("button", { name: "Open menu" }).click()
  await page.locator("header .brand").click()
  await expect(page).toHaveURL(origin + "/")
  await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false")
  await page.goto("/contact")
  await expect(page.getByRole("heading", { name: "Contact the hotel" })).toBeVisible()
  await expect(page.locator("main").getByRole("link", { name: "+917800622260" })).toHaveAttribute("href", "tel:+917800622260")
  const routes = [
    "/about", "/rooms", "/rooms/ac", "/rooms/non-ac", "/services", "/policies", "/privacy", "/contact", "/gallery",
    "/login", "/register", "/forgot-password", "/booking", "/admin/login", "/admin/forgot-password",
    ...["restaurant", "birthday-party", "engagement", "conference-hall", "reception", "marriage-party"].map(slug => "/services/" + slug)
  ]
  const publicScreens = { "/rooms": "rooms", "/services": "services", "/gallery": "gallery",
    "/login": "guest-login", "/register": "guest-registration" }
  for (const url of routes) {
    const response = await page.goto(url)
    expect(response.status()).toBe(200)
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
    await checkLayouts(page, url)
    await revealImages(page, "img")
    await expect.poll(() => page.locator("img").evaluateAll(images =>
      images.every(image => image.complete && image.naturalWidth > 0 && image.hasAttribute("alt"))
    ), { message: "Images on " + url }).toBe(true)
    if (publicScreens[url]) await capture(page, publicScreens[url])
  }
  expect(failures).toEqual([])
})

test("unverified guest registration, counter checkout, owner receipt, login/logout and safe recovery", async ({ page, browser }) => {
  const selectedRoomId = await availability(page, 4)
  await expect(page.getByRole("heading", { name: "Sign in to book" })).toBeVisible()
  await register(page)
  expect(new URL(page.url()).searchParams.get("roomId")).toBe(selectedRoomId)
  await expect(page.getByRole("heading", { name: "Stay summary" })).toBeVisible()
  await checkLayouts(page, "Guest checkout")
  await capture(page, "checkout")
  await expect(page.getByText("₹599", { exact: true }).first()).toBeVisible()
  await expect(page.locator('input[value="RAZORPAY"]')).toBeDisabled()
  await page.getByRole("button", { name: "Confirm Booking" }).click()
  await expect(page.getByRole("heading", { name: "Booking details" })).toBeVisible()
  await expect(page.getByText("Unpaid", { exact: true })).toBeVisible()
  await checkLayouts(page, "Booking confirmation")
  await capture(page, "booking-confirmation")
  const path = new URL(page.url()).pathname
  const id = path.split("/").at(-1)
  await expect(page.getByText("Room number", { exact: true })).toBeVisible()
  const { data: booked } = await (await page.request.get("/api/bookings/" + id)).json()
  expect(booked.roomId).toBe(selectedRoomId)
  expect(booked.guestMobile).toBeUndefined()
  expect((await page.request.get("/api/admin/bookings/" + id + "/receipt?format=pdf")).status()).toBe(401)
  const liveAvailability = await page.request.get("/api/rooms/availability?" + new URLSearchParams({
    checkInDate: future(4), checkOutDate: future(5), numberOfGuests: "2", roomType: "AC"
  }))
  expect((await liveAvailability.json()).data).toHaveLength(9)
  const unauthorized = await page.request.get("/api/admin/dashboard")
  expect(unauthorized.status()).toBe(401)
  const csrf = await page.request.post("/api/auth/guest/logout", { headers: { Origin: "https://invalid.example" } })
  expect(csrf.status()).toBe(403)
  const other = await browser.newContext({ baseURL: origin })
  const otherResponse = await other.request.post("/api/auth/guest/register", { headers: { Origin: origin }, data: {
    fullName: "Other Guest", phone: "9801111123", password, confirmPassword: password
  } })
  expect(otherResponse.status()).toBe(201)
  expect((await other.request.get("/api/bookings/" + id)).status()).toBe(404)
  expect((await other.request.get("/api/bookings/" + id + "/receipt?format=pdf")).status()).toBe(404)
  await other.close()
  await page.getByRole("link", { name: "View Printable Document" }).click()
  await expect(page.getByRole("heading", { name: "Booking Confirmation — Payment Due" })).toBeVisible()
  await checkLayouts(page, "Printable confirmation")
  const pdf = await page.request.get("/api/bookings/" + id + "/receipt?format=pdf")
  expect(pdf.status()).toBe(200)
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-")
  await savePDF(page, "booking-confirmation")
  await page.getByRole("navigation", { name: "Guest and hotel links" }).getByRole("link", { name: "My Bookings", exact: true }).click()
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible()
  await expect(page.getByText("Upcoming stays", { exact: true })).toBeVisible()
  await checkLayouts(page, "Guest dashboard")
  await capture(page, "guest-dashboard")
  await page.getByRole("button", { name: "Sign Out" }).click()
  await expect(page).toHaveURL("/")
  await page.goto("/login")
  await page.getByRole("link", { name: "Forgot Password?" }).click()
  await page.getByLabel("Registered mobile number").fill("9801111130")
  await page.getByRole("button", { name: "Send SMS Code" }).click()
  await expect(page.getByText("If the registered mobile number is eligible", { exact: false })).toBeVisible()
  await page.getByLabel("Verification code").fill(testCode)
  await page.getByRole("button", { name: "Verify Code" }).click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText("invalid, expired")
  await page.goto("/login")
  await page.locator('input[name="identifier"]').fill("9801111122")
  await page.locator('input[name="password"]').fill("WrongPassword123!")
  await page.getByRole("button", { name: "Sign In" }).click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Invalid login")
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole("button", { name: "Sign In" }).click()
  await expect(page).toHaveURL(origin + "/")
  await page.getByRole("link", { name: "View your profile" }).click()
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible()
})

test("service enquiry, admin email and phone login, management, counter payment and notifications", async ({ page }) => {
  const errors = observeBrowser(page)
  const guest = await page.request.post("/api/auth/guest/register", { headers: { Origin: origin }, data: {
    fullName: "Admin Workflow Guest", phone: "9801111199", password, confirmPassword: password
  } })
  expect(guest.status()).toBe(201)
  const rooms = await (await page.request.get("/api/rooms?roomType=AC")).json()
  const created = await page.request.post("/api/bookings", { headers: { Origin: origin }, data: {
    roomId: rooms.data[0]._id, checkInDate: future(10), checkOutDate: future(11), numberOfGuests: 2,
    paymentMethod: "PAY_AT_COUNTER", idempotencyKey: "admin-workflow-test-booking"
  } })
  expect(created.status()).toBe(201)
  const record = (await created.json()).data
  await page.goto("/services/conference-hall")
  await expect(page.getByLabel("Full name")).toHaveValue("Admin Workflow Guest")
  await expect(page.getByLabel("Mobile number")).toHaveValue("+919801111199")
  await page.getByLabel("Event date").fill(future(12))
  await page.getByLabel("Number of guests").fill("20")
  await page.getByLabel("Message").fill("Meeting space for a full day.")
  await page.getByLabel("Event time (IST)").fill("19:30")
  await page.getByRole("button", { name: "Review Enquiry" }).click()
  await expect(page.getByRole("heading", { name: "Review enquiry" })).toBeVisible()
  await page.getByRole("button", { name: "Send Enquiry" }).click()
  await expect(page.getByText("Enquiry received")).toBeVisible()
  await adminLogin(page, "browser-admin@example.test")
  const emailIdentity = await (await page.request.get("/api/auth/admin/me", { maxRetries: 1 })).json()
  await expect(page.getByText("Verified revenue", { exact: false })).toBeVisible()
  await checkLayouts(page, "Admin dashboard")
  await capture(page, "admin-dashboard")
  await nav(page, "Rooms").click()
  await page.getByRole("button", { name: "Add Room", exact: true }).click()
  await page.getByLabel("Room number").fill("TEST-BROWSER-102")
  await page.getByLabel("Room title").fill("Browser Test Inventory")
  await page.getByLabel("Description").fill("Isolated browser test inventory only")
  await page.getByLabel("Nightly price (₹)").fill("699.35")
  await page.getByLabel("Guest capacity").fill("2")
  const roomCreated = page.waitForResponse(response => response.request().method() === "POST" &&
    new URL(response.url()).pathname === "/api/admin/rooms")
  await page.getByRole("button", { name: "Save Room" }).click()
  const createdRoomResponse = await roomCreated
  expect(createdRoomResponse.status()).toBe(201)
  expect((await createdRoomResponse.json()).data.priceInPaise).toBe(69935)
  await expect(page.getByRole("heading", { name: "TEST-BROWSER-102 · Browser Test Inventory" })).toBeVisible()
  await checkLayouts(page, "Admin rooms")
  await capture(page, "admin-rooms")
  const card = page.locator("article").filter({ hasText: "TEST-BROWSER-102" })
  await card.getByRole("button", { name: "Edit Room" }).click()
  await expect(card.getByLabel("Nightly price (₹)")).toHaveValue("699.35")
  await card.getByLabel("Nightly price (₹)").fill("709.07")
  await card.getByLabel("Operational status").selectOption("MAINTENANCE")
  const roomUpdate = page.waitForResponse(response => response.request().method() === "PATCH" &&
    new URL(response.url()).pathname.startsWith("/api/admin/rooms/"), { timeout: 40000 })
  await card.getByRole("button", { name: "Save Room" }).click()
  const updatedRoomResponse = await roomUpdate
  expect(updatedRoomResponse.status()).toBe(200)
  expect((await updatedRoomResponse.json()).data.priceInPaise).toBe(70907)
  await expect(card.locator(".pill").filter({ hasText: /^Maintenance$/ })).toBeVisible()
  await nav(page, "Guests").click()
  await expect(page.getByRole("heading", { name: "Admin Workflow Guest", exact: true })).toBeVisible()
  await checkLayouts(page, "Admin guests")
  await nav(page, "Bookings").click()
  await page.getByLabel("Search").fill(record.bookingReference)
  await page.getByLabel("Room category").selectOption("AC")
  await page.getByRole("button", { name: "Apply Filters" }).click()
  await expect(page.getByText("Registered mobile · +919801111199", { exact: true })).toBeVisible()
  await page.getByLabel("Search").fill("9801111199")
  await page.getByRole("button", { name: "Apply Filters" }).click()
  await expect(page.getByText(record.bookingReference, { exact: false })).toBeVisible()
  await expect(page.getByText("Registered mobile · +919801111199", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Record Counter Payment" }).first().click()
  await page.getByRole("button", { name: "Confirm", exact: true }).click()
  await expect(page.locator(".pill").filter({ hasText: /^Paid$/ })).toBeVisible()
  await checkLayouts(page, "Admin bookings")
  await capture(page, "admin-bookings")
  await page.getByRole("link", { name: "View Receipt" }).first().click()
  await expect(page.getByRole("heading", { name: "Payment Receipt — Paid" })).toBeVisible({ timeout: 40000 })
  await expect(page.getByText("Registered mobile", { exact: true })).toBeVisible()
  await expect(page.getByText("+919801111199", { exact: true })).toBeVisible()
  await expect(page.getByText("Receipt number", { exact: true })).toBeVisible()
  await expect(page.getByRole("link", { name: "Download PDF" })).toBeVisible()
  await capture(page, "admin-receipt-preview")
  await page.emulateMedia({ media: "print" })
  await expect(page.getByRole("navigation", { name: "Admin navigation" })).toBeHidden()
  await expect(page.getByText("+919801111199", { exact: true })).toBeVisible()
  await capture(page, "admin-receipt-print")
  await page.emulateMedia({ media: null })
  await savePDF(page, "payment-receipt")
  await page.goto("/admin/bookings")
  await nav(page, "Payments").click()
  const paidRecord = page.locator("article").filter({ hasText: record.bookingReference })
  await expect(paidRecord.locator(".pill").filter({ hasText: /^Received$/ })).toBeVisible()
  await checkLayouts(page, "Admin payments")
  await capture(page, "admin-payments")
  await nav(page, "Enquiries").click()
  const enquiryCard = page.locator("article").filter({ hasText: "Meeting space for a full day." })
  await expect(enquiryCard).toBeVisible()
  await enquiryCard.getByText("Manage enquiry").click()
  await enquiryCard.getByLabel("Internal notes").fill("Call to confirm time.")
  await enquiryCard.getByRole("button", { name: "Save Enquiry" }).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()
  await checkLayouts(page, "Admin enquiries")
  await capture(page, "admin-enquiries")
  await nav(page, "Notifications").click()
  await expect(page.getByText("New service enquiry", { exact: true }).first()).toBeVisible()
  await capture(page, "admin-notifications")
  await page.getByRole("button", { name: "Mark as Read" }).first().click()
  await expect(page.getByText("Read", { exact: true }).first()).toBeVisible()
  await checkLayouts(page, "Admin notifications")
  await nav(page, "Settings").click()
  await expect(page.getByLabel("Hotel name")).toHaveValue("The Grand Hotel Chaman")
  await checkLayouts(page, "Admin settings")
  await expect(page.getByLabel("Check-in time")).toHaveValue("12:00")
  await expect(page.getByLabel("Check-out time")).toHaveValue("11:00")
  await page.getByRole("button", { name: "Save Settings" }).click()
  await expect(page.getByText("Settings saved.")).toBeVisible()
  const publicSettings = await (await page.request.get("/api/settings")).json()
  expect(publicSettings.data.checkInTime).toBe("12:00")
  expect(publicSettings.data.checkOutTime).toBe("11:00")
  await page.getByRole("button", { name: "Sign Out" }).click()
  await expect(page).toHaveURL("/admin/login")
  await adminLogin(page, "9801111111")
  const mobileIdentity = await (await page.request.get("/api/auth/admin/me")).json()
  expect(mobileIdentity.data._id).toBe(emailIdentity.data._id)
  expect(errors).toEqual([])
})

test("checkout recovers a committed booking after a lost response and browser refresh", async ({ page }) => {
  await availability(page, 26)
  await register(page, "9801111146")
  await expect(page.getByRole("heading", { name: "Stay summary" })).toBeVisible()
  let original
  let bookingId
  await page.route("**/api/bookings", async route => {
    original = route.request().postDataJSON()
    const response = await route.fetch()
    expect(response.status()).toBe(201)
    bookingId = (await response.json()).data._id
    await route.abort("failed")
  }, { times: 1 })
  await page.getByRole("button", { name: "Confirm Booking" }).click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText("booking response did not arrive")
  // Represent the last room being committed by the just-finished request.
  await page.route("**/api/rooms/availability?*", route => route.fulfill({ json: { data: [] } }))
  await page.reload()
  await expect(page.getByRole("heading", { name: "Room unavailable" })).toBeVisible()
  const retry = page.waitForRequest(request => request.url().endsWith("/api/bookings") && request.method() === "POST")
  await page.getByRole("button", { name: "Recover previous checkout" }).click()
  expect((await retry).postDataJSON()).toEqual(original)
  await expect(page).toHaveURL(url => url.pathname === `/booking/${bookingId}`)
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith("hotel-checkout-v2:")))).toHaveLength(0)
  const history = await (await page.request.get("/api/bookings")).json()
  expect(history.data.items.filter(item => item._id === bookingId)).toHaveLength(1)
  expect(history.data.total).toBe(1)
})

test("each protected admin API rejects an anonymous request and a guest cookie", async ({ page }) => {
  const id = "a".repeat(24)
  const routes = [
    ...["dashboard", "rooms", "bookings", "guests", "payments", "enquiries", "notifications", "settings", "bookings/" + id]
      .map(path => ["GET", "/api/admin/" + path]),
    ...["rooms", "payments/reconcile"].map(path => ["POST", "/api/admin/" + path]),
    ...["rooms", "bookings", "guests", "enquiries", "notifications"].map(path => ["PATCH", "/api/admin/" + path + "/" + id]),
    ["PATCH", "/api/admin/settings"], ["GET", "/api/auth/admin/me"], ["POST", "/api/auth/admin/change-password"]
  ]
  const assertBlocked = async () => {
    for (const [method, path] of routes) {
      const response = await page.request.fetch(path, { method, headers: { Origin: origin }, ...(method === "GET" ? {} : { data: {} }) })
      expect(response.status(), method + " " + path).toBe(401)
    }
  }
  await assertBlocked()
  const account = await page.request.post("/api/auth/guest/register", { headers: { Origin: origin }, data: {
    fullName: "Authorization Audit Guest", phone: "9801111154", password, confirmPassword: password
  } })
  expect(account.status()).toBe(201)
  await assertBlocked()
  await page.goto("/admin/dashboard")
  await expect(page).toHaveURL("/admin/login")
})

test("admin form validates, shows pending state and invalidates only its signed-out session", async ({ page, browser }) => {
  await page.goto("/admin/login")
  const identifier = page.locator('input[name="identifier"]')
  const passwordField = page.locator('input[name="password"]')
  await page.getByRole("button", { name: "Sign In", exact: true }).click()
  expect(await identifier.evaluate(input => input.validity.valueMissing)).toBe(true)
  await passwordField.fill("BrowserAdmin123!")
  await page.getByRole("button", { name: "Show password", exact: true }).click()
  await expect(passwordField).toHaveAttribute("type", "text")
  await page.getByRole("button", { name: "Hide password", exact: true }).click()
  for (const invalid of ["broken@", "999"]) {
    await identifier.fill(invalid)
    await page.getByRole("button", { name: "Sign In", exact: true }).click()
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible()
  }
  let release
  const pending = new Promise(resolve => { release = resolve })
  await page.route("**/api/auth/admin/login", async route => { await pending; await route.continue() }, { times: 1 })
  await identifier.fill("browser-admin@example.test")
  try {
    await page.getByRole("button", { name: "Sign In", exact: true }).click()
    await expect(page.getByRole("button", { name: "Please wait…" })).toBeDisabled()
  } finally { release() }
  await expect(page).toHaveURL("/admin/dashboard")
  await page.reload()
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible()
  const original = (await page.context().cookies()).find(cookie => cookie.name === "chaman_admin")
  expect(original?.httpOnly).toBe(true)
  expect(original?.sameSite).toBe("Lax")
  const independent = await browser.newContext({ baseURL: origin })
  try {
    const another = await independent.request.post("/api/auth/admin/login", {
      headers: { Origin: origin }, data: { identifier: "9801111111", password: "BrowserAdmin123!" }
    })
    expect(another.status()).toBe(200)
    await page.getByRole("button", { name: "Sign Out" }).click()
    await expect(page).toHaveURL("/admin/login")
    expect((await independent.request.get("/api/auth/admin/me")).status()).toBe(200)
    await page.context().addCookies([original])
    expect((await page.request.get("/api/auth/admin/me")).status()).toBe(401)
  } finally { await independent.close() }
})

test("mocked Razorpay checkout resumes after dismissal and failure and verifies the same order", async ({ page }) => {
  const guest = await page.request.post("/api/auth/guest/register", { headers: { Origin: origin }, data: {
    fullName: "Online Workflow Guest", phone: "9801111166", password, confirmPassword: password
  } })
  expect(guest.status()).toBe(201)
  const id = "a".repeat(24)
  const mockBooking = {
    _id: id, bookingReference: "CH-MOCK-PAYMENT", guestName: "Online Workflow Guest", paymentMethod: "RAZORPAY",
    bookingStatus: "CONFIRMED", paymentStatus: "PAID", numberOfGuests: 2, numberOfNights: 1, totalAmountInPaise: 59900,
    taxInPaise: 0, checkInDate: future(8), checkOutDate: future(9),
    roomPriceSnapshot: { title: "AC Room", priceInPaise: 59900 }
  }
  const pendingBooking = { ...mockBooking, bookingStatus: "PENDING_PAYMENT", paymentStatus: "PENDING" }
  let selectedRoomId
  let orderRequests = 0
  let verificationRequests = 0
  await page.route("**/api/settings", route => route.fulfill({ json: { data: { onlinePaymentsAvailable: true } } }))
  await page.route("**/api/bookings", async route => {
    expect(route.request().postDataJSON().paymentMethod).toBe("RAZORPAY")
    expect(route.request().postDataJSON().roomType).toBe("AC")
    expect(route.request().postDataJSON().roomId).toBe(selectedRoomId)
    await route.fulfill({ status: 201, json: { data: pendingBooking } })
  })
  await page.route("**/api/payments/create-order", async route => {
    orderRequests++
    expect(route.request().postDataJSON()).toEqual({ bookingId: id })
    await route.fulfill({ json: { data: { orderId: "order_fixture", keyId: "rzp_test_fixture", amount: 59900, currency: "INR" } } })
  })
  await page.route("https://checkout.razorpay.com/v1/checkout.js", route => route.fulfill({
    contentType: "application/javascript",
    body: `window.Razorpay = class {
      constructor(options) { this.options = options }
      on(_, onFailure) { this.onFailure = onFailure }
      open() { window.fixtureCheckout = this; window.openedFixtureCheckout = (window.openedFixtureCheckout || 0) + 1 }
    }`
  }))
  await page.route("**/api/payments/verify", async route => {
    verificationRequests++
    expect(route.request().postDataJSON()).toEqual({ bookingId: id, orderId: "order_fixture", paymentId: "pay_fixture", signature: "mock_signature" })
    await route.fulfill({ json: { data: mockBooking } })
  })
  await page.route("**/api/bookings/" + id, route => route.fulfill({ json: { data: verificationRequests ? mockBooking : pendingBooking } }))
  selectedRoomId = await availability(page, 8)
  await expect(page.locator('input[value="RAZORPAY"]')).toBeEnabled()
  await page.locator('input[value="RAZORPAY"]').check()
  await page.getByRole("button", { name: "Continue to Payment" }).click()
  await expect.poll(() => page.evaluate(() => window.openedFixtureCheckout)).toBe(1)
  await page.evaluate(() => window.fixtureCheckout.options.modal.ondismiss())
  await expect(page.getByText("CH-MOCK-PAYMENT", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Continue Payment" }).click()
  await expect.poll(() => page.evaluate(() => window.openedFixtureCheckout)).toBe(2)
  await page.evaluate(() => window.fixtureCheckout.onFailure())
  await expect(page.getByRole("button", { name: "Processing payment…" })).toBeDisabled()
  await page.evaluate(() => window.fixtureCheckout.options.modal.ondismiss())
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Payment did not succeed.")
  await page.reload()
  await page.getByRole("button", { name: "Continue Payment" }).click()
  await expect.poll(() => page.evaluate(() => window.openedFixtureCheckout)).toBe(1)
  await page.evaluate(() => {
    window.fixtureCheckout.options.handler({ razorpay_order_id: "order_fixture", razorpay_payment_id: "pay_fixture", razorpay_signature: "mock_signature" })
    window.fixtureCheckout.options.modal.ondismiss()
  })
  await expect(page.getByText("Paid", { exact: true })).toBeVisible()
  expect(orderRequests).toBe(3)
  expect(verificationRequests).toBe(1)
})

test("mocked recovery proceeds from challenge to code to a new password", async ({ page }) => {
  const challengeId = "b".repeat(64)
  const grant = "c".repeat(64)
  await page.route("**/api/auth/recovery/request", route => route.fulfill({ json: { data: {
    challengeId, message: "If delivery is available, a code will arrive shortly."
  } } }))
  await page.route("**/api/auth/recovery/verify", async route => {
    expect(route.request().postDataJSON()).toEqual({ challengeId, code: "194204" })
    await route.fulfill({ json: { data: { grant } } })
  })
  await page.route("**/api/auth/recovery/reset", async route => {
    expect(route.request().postDataJSON()).toEqual({ challengeId, grant, password, confirmPassword: password })
    await route.fulfill({ json: { data: { reset: true } } })
  })
  await page.goto("/forgot-password")
  await page.getByLabel("Registered mobile number").fill("9801111122")
  await page.getByRole("button", { name: "Send SMS Code" }).click()
  await page.getByLabel("Verification code").fill("194204")
  await page.getByRole("button", { name: "Verify Code" }).click()
  await page.locator('input[name="password"]').fill(password)
  await page.locator('input[name="confirmPassword"]').fill(password)
  await page.getByRole("button", { name: "Reset Password" }).click()
  await expect(page.getByRole("heading", { name: "Password updated" })).toBeVisible()
})

test("credentials stay out of the URL before JavaScript loads", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: origin })
  try {
    const page = await context.newPage()
    await page.goto("/login")
    await page.locator('input[name="identifier"]').fill("9801111122")
    await page.locator('input[name="password"]').fill(password)
    const submitted = page.waitForRequest(request => request.method() === "POST" && request.isNavigationRequest())
    await page.getByRole("button", { name: "Sign In" }).click()
    const request = await submitted
    expect(new URL(request.url()).search).toBe("")
    expect(request.postData()).toContain("password=")
  } finally {
    await context.close()
  }
})

test("administrator settings use password changes and expose OTP only in forgotten-password recovery", async ({ page }) => {
  await adminLogin(page, "browser-admin@example.test")
  await page.goto("/admin/settings")
  await expect(page.getByRole("heading", { name: "Change admin password" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Send SMS Code" })).toHaveCount(0)
  expect((await page.request.post("/api/auth/admin/phone/request", { headers: { Origin: origin }, data: {} })).status()).toBe(404)
  expect((await page.request.post("/api/auth/guest/phone/verify", { headers: { Origin: origin }, data: {} })).status()).toBe(404)
  await page.goto("/admin/forgot-password")
  await expect(page.getByLabel("Registered mobile number")).toBeVisible()
  await expect(page.getByRole("button", { name: "Send SMS Code" })).toBeVisible()
  await expect(page.getByRole("combobox")).toHaveCount(0)
})

test("non-AC room selection is responsive, survives login and recovers from lost availability", async ({ page, browser }) => {
  const headers = { Origin: origin }
  const guest = { fullName: "Selection Browser Fixture", phone: "9801111288", password, confirmPassword: password }
  expect((await page.request.post("/api/auth/guest/register", { headers, data: guest })).status()).toBe(201)
  await page.context().clearCookies()
  const stay = { checkInDate: future(151), checkOutDate: future(152), numberOfGuests: 2, roomType: "NON_AC" }
  const query = new URLSearchParams(stay)
  const { data: rooms } = await (await page.request.get("/api/rooms/availability?" + query)).json()
  expect(rooms.length).toBeGreaterThan(1)
  const chosen = rooms[1]
  await page.goto("/booking?" + query)
  await page.getByRole("button", { name: "Select Room" }).click()
  const radio = page.getByRole("radio", { name: "Room " + chosen.roomNumber, exact: true })
  const checkout = page.getByRole("button", { name: "Continue to Checkout" })
  await expect(checkout).toBeDisabled()
  await radio.focus()
  await expect(radio).toBeFocused()
  await radio.press("Space")
  await expect(radio).toBeChecked()
  await expect(checkout).toBeEnabled()
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 940 })
    await expect(radio).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "Room selector at " + width).toBeLessThanOrEqual(width)
    if (width === 390 || width === 1440) {
      await radio.evaluate(input => input.scrollIntoView({ block: "center" }))
      await capture(page, "room-selection-" + width, width)
    }
  }
  await checkout.click()
  await page.waitForURL("**/checkout?*")
  await page.getByRole("main").getByRole("link", { name: "Guest Login" }).click()
  await page.locator('input[name="identifier"]').fill(guest.phone)
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole("button", { name: "Sign In", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Stay summary" })).toBeVisible()
  expect(new URL(page.url()).searchParams.get("roomId")).toBe(chosen._id)
  expect(new URL(page.url()).searchParams.get("roomNumber")).toBe(chosen.roomNumber)
  await expect(page.getByRole("main").getByText(chosen.roomNumber, { exact: true })).toBeVisible()
  const competitor = await browser.newContext({ baseURL: origin })
  try {
    expect((await competitor.request.post("/api/auth/guest/register", { headers, data: { ...guest, phone: "9801111289" } })).status()).toBe(201)
    const selection = { ...stay, roomId: chosen._id, roomNumber: chosen.roomNumber, paymentMethod: "PAY_AT_COUNTER", idempotencyKey: randomUUID() }
    const response = await competitor.request.post("/api/bookings", { headers, data: { ...selection, expectedTotalAmountInPaise: 1 } })
    expect(response.status()).toBe(409)
    expect((await response.json()).code).toBe("PRICE_CHANGED")
    const booked = await competitor.request.post("/api/bookings", { headers, data: { ...selection, expectedTotalAmountInPaise: chosen.totalAmountInPaise } })
    expect(booked.status()).toBe(201)
    expect((await booked.json()).data.roomId).toBe(chosen._id)
  } finally { await competitor.close() }
  await page.getByRole("button", { name: "Confirm Booking" }).click()
  await expect(page.getByRole("heading", { name: "Room unavailable" })).toBeVisible()
  await expect(page.getByText("Select an available room number for your stay.")).toBeVisible()
  await page.getByRole("link", { name: "Search Rooms" }).click()
  await page.getByRole("button", { name: "Select Room" }).click()
  await expect(page.getByRole("radio", { name: "Room " + chosen.roomNumber, exact: true })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Continue to Checkout" })).toBeDisabled()
  const history = await (await page.request.get("/api/bookings")).json()
  expect(history.data.total).toBe(0)
})

test("service cart persists across login, event time reaches the guest profile and admins can deactivate services", async ({ page }) => {
  const guest = { fullName: "Service Cart Fixture", phone: "9801111319", password, confirmPassword: password }
  expect((await page.request.post("/api/auth/guest/register", { headers: { Origin: origin }, data: guest })).status()).toBe(201)
  await page.context().clearCookies()
  await page.goto("/services")
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 940 })
    await expect(page.getByRole("heading", { name: "Restaurant" })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Restaurant" }) }).getByRole("button", { name: "Add to Service Cart" }).click()
  await page.getByRole("link", { name: "Service Cart (1)" }).click()
  await page.getByLabel("Event date").fill(future(12))
  await page.getByLabel("Event time (IST)").fill("20:15")
  await page.getByLabel("Number of guests").fill("12")
  await page.getByLabel("Message").fill("Synthetic restaurant enquiry from the separate service cart.")
  await capture(page, "service-cart")
  await page.getByRole("link", { name: "Sign In to Save to Your Profile" }).click()
  await page.locator('input[name="identifier"]').fill(guest.phone)
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole("button", { name: "Sign In", exact: true }).click()
  await expect(page).toHaveURL(origin + "/services/cart")
  await expect(page.getByLabel("Event time (IST)")).toHaveValue("20:15")
  await expect(page.getByLabel("Mobile number")).toHaveValue("+919801111319")
  await page.getByRole("button", { name: "Review Enquiry" }).click()
  await capture(page, "service-enquiry-review")
  await page.getByRole("button", { name: "Send Enquiry" }).click()
  await expect(page.getByText("Enquiry received")).toBeVisible()
  const profile = await (await page.request.get("/api/auth/guest/profile")).json()
  expect(profile.data.enquiries.items).toEqual([expect.objectContaining({ eventTime: "20:15", numberOfGuests: 12 })])
  expect(profile.data.bookings.items).toEqual([])
  expect((await page.request.get("/api/admin/services")).status()).toBe(401)
  await adminLogin(page, "browser-admin@example.test")
  await nav(page, "Services").click()
  const service = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Restaurant" }) })
  await expect(service.getByText("Active", { exact: true })).toBeVisible()
  await capture(page, "admin-services")
  await service.getByRole("button", { name: "Edit Service" }).click()
  await service.getByLabel("Active listing").uncheck()
  await service.getByRole("button", { name: "Save Service" }).click()
  await expect(service.getByText("Inactive", { exact: true })).toBeVisible()
  expect((await (await page.request.get("/api/services")).json()).data.some(entry => entry.slug === "restaurant")).toBe(false)
})
