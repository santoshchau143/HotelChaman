import { expect, test } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { hotelToday } from "../../src/lib/validation.js"

const origin = "http://127.0.0.1:3101"
const profilePath = "/api/auth/guest/profile"
const artifacts = process.env.CHAMAN_TEST_ARTIFACTS ? process.env.CHAMAN_TEST_ARTIFACTS + "/profile" : "artifacts/phase-14"
const password = "ProfileFixture123!"
const headers = { Origin: origin }
const future = days => new Date(Date.parse(hotelToday()) + days * 86400000).toISOString().slice(0, 10)
const menu = page => page.getByRole("navigation", { name: "Main navigation" })
const footer = page => page.getByRole("navigation", { name: "Guest and hotel links" })
const avatar = page => page.getByRole("link", { name: "View your profile" })

async function createGuest(context, phone, name = "Profile Fixture") {
  const res = await context.request.post("/api/auth/guest/register", { headers,
    data: { fullName: name, phone, password, confirmPassword: password } })
  expect(res.status()).toBe(201)
  return (await res.json()).data
}

async function login(page, phone, next = "") {
  await page.goto("/login" + (next ? "?next=" + encodeURIComponent(next) : ""))
  await page.getByLabel("Mobile number").fill(phone)
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole("button", { name: "Sign In", exact: true }).click()
}

test("guest navigation updates at all six widths, profile opens directly, and logout restores links", async ({ page, context }) => {
  const pageErrors = []
  const failedResponses = []
  const failedRequests = []
  page.on("pageerror", error => pageErrors.push(error.message))
  page.on("console", event => { if (event.type() === "error") pageErrors.push(event.text()) })
  page.on("response", response => { if (response.status() >= 400) failedResponses.push(new URL(response.url()).pathname) })
  page.on("requestfailed", request => {
    if (request.failure()?.errorText !== "net::ERR_ABORTED") failedRequests.push(new URL(request.url()).pathname)
  })
  const toggle = page.getByRole("button", { name: "Open menu" })
  const explore = page.getByRole("navigation", { name: "Footer navigation" })
  await createGuest(context, "9801111301")
  await context.clearCookies()
  await page.goto("/about")
  const widths = [320, 375, 390, 768, 1024, 1440]
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    if (width <= 1060) await toggle.click()
    await expect(menu(page).getByRole("link", { name: "Guest Login" })).toBeVisible()
    await expect(menu(page).getByRole("link", { name: "Admin Login" })).toBeVisible()
    await expect(avatar(page)).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width <= 1060) await page.keyboard.press("Escape")
  }
  await expect(explore.getByRole("link").first()).toHaveText("Home")
  await explore.getByRole("link", { name: "Home", exact: true }).click()
  await expect(page).toHaveURL(origin + "/")
  await login(page, "9801111301")
  await expect(page).toHaveURL(origin + "/")
  await expect(avatar(page)).toHaveAttribute("href", "/profile")
  await expect(avatar(page)).not.toHaveAttribute("aria-haspopup", /.+/)
  await expect(avatar(page).locator("button, a")).toHaveCount(0)
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(footer(page).getByRole("link", { name: "My Profile" })).toBeVisible()
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    if (width <= 1060) await toggle.click()
    for (const nav of [menu(page), footer(page)]) {
      await expect(nav.getByRole("link", { name: "Guest Login" })).toHaveCount(0)
      await expect(nav.getByRole("link", { name: "Admin Login" })).toHaveCount(0)
    }
    if (width <= 1060) await page.keyboard.press("Escape")
    await expect(avatar(page)).toBeInViewport()
    const bounds = await avatar(page).boundingBox()
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await avatar(page).click({ position: { x: 8, y: Math.floor(bounds.height / 2) } })
    await expect(page).toHaveURL(origin + "/profile")
    await expect(page.getByRole("heading", { name: "Profile Fixture" })).toBeVisible()
    for (const text of ["You have no bookings yet.", "You have no payment history yet.", "You have no service enquiries yet."]) {
      await expect(page.getByText(text)).toBeVisible()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width === 320 || width === 1440) await page.screenshot({ path: artifacts + "/after-profile-" + width + ".png", fullPage: true })
    await page.goBack()
    await expect(page).toHaveURL(origin + "/")
  }
  await page.goForward()
  await page.reload()
  await expect(page.getByRole("heading", { name: "Profile Fixture" })).toBeVisible()
  await page.goto("/about")
  await avatar(page).focus()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Shift+Tab")
  await expect(avatar(page)).toBeFocused()
  expect(await avatar(page).evaluate(link => getComputedStyle(link).outlineStyle)).not.toBe("none")
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(origin + "/profile")
  await footer(page).getByRole("link", { name: "My Enquiries" }).click()
  await expect(page).toHaveURL(origin + "/profile#enquiries")
  await page.getByRole("button", { name: "Sign Out", exact: true }).click()
  await expect(page).toHaveURL(origin + "/")
  await expect(avatar(page)).toHaveCount(0)
  for (const nav of [menu(page), footer(page)]) {
    await expect(nav.getByRole("link", { name: "Guest Login" })).toBeVisible()
    await expect(nav.getByRole("link", { name: "Admin Login" })).toBeVisible()
  }
  expect(pageErrors).toEqual([])
  expect(failedResponses).toEqual([])
  expect(failedRequests).toEqual([])
})

test("profile recovers from slow, offline and server errors and handles expired or anonymous sessions", async ({ page, context, browser }) => {
  const anonymous = await browser.newPage({ baseURL: origin })
  try {
    await anonymous.goto("/profile")
    await expect(anonymous.getByRole("heading", { name: "Sign in to view your profile" })).toBeVisible()
    expect((await anonymous.request.get(profilePath)).status()).toBe(401)
  } finally { await anonymous.close() }
  await createGuest(context, "9801111302", "Recovery Fixture")
  await page.goto("/")
  await expect(avatar(page)).toBeVisible()
  const pattern = url => url.pathname === profilePath
  let release
  const gate = new Promise(resolve => { release = resolve })
  const stall = async route => { await gate; await route.abort("failed").catch(() => {}) }
  await page.route(pattern, stall)
  await avatar(page).click()
  await expect(page.getByRole("status")).toHaveText("Loading your profile…")
  await expect(page.getByRole("heading", { name: "We couldn’t load your profile" })).toBeVisible({ timeout: 18000 })
  await expect(page.getByRole("main").getByRole("alert")).toContainText("took too long")
  release()
  await page.unroute(pattern, stall)
  await page.route(pattern, route => route.abort("internetdisconnected"), { times: 1 })
  await page.getByRole("button", { name: "Retry" }).click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Check your connection")
  await page.route(pattern, route => route.fulfill({ status: 503, json: { error: "Please try again shortly." } }), { times: 1 })
  await page.getByRole("button", { name: "Retry" }).click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Please try again shortly.")
  await page.screenshot({ path: artifacts + "/after-profile-retry.png" })
  await page.getByRole("button", { name: "Retry" }).click()
  await expect(page.getByRole("heading", { name: "Recovery Fixture" })).toBeVisible()
  await context.addCookies([{ name: "chaman_guest", value: "invalid-session-fixture", url: origin }])
  await page.reload()
  await expect(page.getByRole("heading", { name: "Your session has expired" })).toBeVisible()
  await expect(avatar(page)).toHaveCount(0)
  await expect(page.getByRole("heading", { name: "Recovery Fixture" })).toHaveCount(0)
})

test("guest profile, documents, payments and enquiries are private and sign-out revokes only the guest session", async ({ page, context, browser }) => {
  const owner = await createGuest(context, "9801111303", "Owner Fixture")
  const other = await browser.newContext({ baseURL: origin })
  try {
    const stranger = await createGuest(other, "9801111304", "Other Fixture")
    const enquiry = { fullName: "Owner Fixture", phone: "9801111303", service: "restaurant",
      message: "Isolated profile fixture", idempotencyKey: randomUUID() }
    const submitted = await context.request.post("/api/enquiries", { headers, data: enquiry })
    expect(submitted.status()).toBe(201)
    const { data: { enquiryReference } } = await submitted.json()
    const unrelated = await other.request.post("/api/enquiries", { headers,
      data: { ...enquiry, idempotencyKey: randomUUID() } })
    expect(unrelated.status()).toBe(201)
    const { data: { enquiryReference: unrelatedReference } } = await unrelated.json()
    const created = await context.request.post("/api/bookings", { headers, data: {
      roomType: "AC", numberOfGuests: 2, paymentMethod: "PAY_AT_COUNTER", checkInDate: future(41), checkOutDate: future(42),
      idempotencyKey: randomUUID(), maxTotalAmountInPaise: 59900
    } })
    expect(created.status()).toBe(201)
    const { data: booking } = await created.json()
    const document = "/api/bookings/" + booking._id + "/receipt?format=pdf&document="
    const view = await context.request.get(profilePath)
    expect(view.headers()["cache-control"]).toContain("private, no-store")
    expect((await page.goto("/profile")).headers()["cache-control"]).toContain("no-store")
    const { data } = await view.json()
    expect(data.account._id).toBe(owner._id)
    expect(data.account).not.toHaveProperty("passwordHash")
    expect(data.account).not.toHaveProperty("phoneVerifiedAt")
    expect(data.summary).toEqual({ total: 1, upcoming: 1, completed: 0, cancelled: 0, pendingPayments: 1 })
    expect(data.bookings.items[0].payment).toMatchObject({ paid: 0, outstanding: booking.totalAmountInPaise, hasReceipt: false })
    expect(data.enquiries.items.map(item => item.reference)).toEqual([enquiryReference])
    await expect(page.getByRole("link", { name: "Download Receipt", exact: true })).toHaveCount(0)
    const [confirmation] = await Promise.all([
      page.waitForEvent("download"), page.getByRole("link", { name: "Download Booking Confirmation" }).click()
    ])
    expect(confirmation.suggestedFilename()).toMatch(/-confirmation\.pdf$/)
    expect((await context.request.get(document + "receipt")).status()).toBe(404)
    expect((await other.request.get("/api/bookings/" + booking._id)).status()).toBe(404)
    const { data: privateView } = await (await other.request.get(profilePath)).json()
    expect(privateView.account._id).toBe(stranger._id)
    expect(privateView.bookings.items).toEqual([])
    expect(privateView.enquiries.items.map(item => item.reference)).toEqual([unrelatedReference])
    expect((await other.request.get(profilePath + "?guestId=" + owner._id)).status()).toBe(400)
    expect((await other.request.get(document + "confirmation")).status()).toBe(404)
    expect((await context.request.patch(profilePath, { headers: { Origin: "https://invalid.example" }, data: { fullName: "Wrong Origin" } })).status()).toBe(403)
    expect((await context.request.patch(profilePath, { headers, data: { phone: "9801111305" } })).status()).toBe(400)
    await page.getByRole("button", { name: "Edit Profile", exact: true }).click()
    await page.getByRole("textbox", { name: "Full name" }).fill("Updated Owner Fixture")
    await page.getByRole("button", { name: "Save Changes" }).click()
    await expect(page.getByRole("heading", { name: "Updated Owner Fixture" })).toBeVisible()
    await page.getByText("Change password", { exact: true }).click()
    await page.locator('input[name="currentPassword"]').fill("WrongPassword123!")
    await page.locator('input[name="password"]').fill("UpdatedFixture123!")
    await page.locator('input[name="confirmPassword"]').fill("UpdatedFixture123!")
    await page.getByRole("button", { name: "Change Password", exact: true }).click()
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Current password is incorrect.")
    await page.locator('input[name="currentPassword"]').fill(password)
    await page.getByRole("button", { name: "Change Password", exact: true }).click()
    await expect(page.getByText("Password changed.")).toBeVisible()
    const adminInput = { identifier: "browser-admin@example.test", password: "BrowserAdmin123!" }
    expect((await context.request.post("/api/auth/admin/login", { headers, data: adminInput })).status()).toBe(200)
    expect((await other.request.post("/api/auth/admin/login", { headers, data: { ...adminInput, identifier: "9801111111" } })).status()).toBe(200)
    expect((await context.request.patch("/api/admin/bookings/" + booking._id, {
      headers, data: { action: "RECORD_COUNTER" }
    })).status()).toBe(200)
    expect((await other.request.get(document + "receipt")).status()).toBe(404)
    const receipt = await context.request.get(document + "receipt")
    expect(receipt.status()).toBe(200)
    expect(receipt.headers()["cache-control"]).toContain("private, no-store")
    expect((await receipt.body()).subarray(0, 5).toString()).toBe("%PDF-")
    const { data: paidView } = await (await context.request.get(profilePath)).json()
    expect(paidView.bookings.items[0].payment).toMatchObject({ paid: booking.totalAmountInPaise, outstanding: 0, hasReceipt: true })
    await page.reload()
    await expect(page.getByRole("link", { name: "Download Receipt", exact: true }).first()).toBeVisible()
    await expect(page.getByText(enquiryReference)).toBeVisible()
    await page.screenshot({ path: artifacts + "/after-populated-profile.png", fullPage: true })
    const guestCookie = (await context.cookies()).find(cookie => cookie.name === "chaman_guest")
    await page.getByRole("button", { name: "Sign Out", exact: true }).click()
    await expect(page).toHaveURL(origin + "/")
    expect((await context.request.get("/api/admin/dashboard")).status()).toBe(200)
    expect((await context.request.get(profilePath)).status()).toBe(401)
    await context.addCookies([guestCookie])
    expect((await context.request.get(profilePath)).status()).toBe(401)
    await page.goto("/profile")
    await expect(page.getByRole("heading", { name: "Your session has expired" })).toBeVisible()
  } finally { await other.close() }
})

test("normal registration goes home, booking return targets are validated, and failed images use the fallback", async ({ page, context }) => {
  await page.goto("/register")
  await page.getByLabel("Full name").fill("New Fixture Guest")
  await page.getByLabel("Mobile number").fill("9801111306")
  await page.locator('input[name="password"]').fill(password)
  await page.locator('input[name="confirmPassword"]').fill(password)
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: "Register", exact: true }).click()
  await expect(page).toHaveURL(origin + "/")
  await expect(avatar(page)).toBeVisible()
  await context.clearCookies()
  const selection = "/checkout?roomType=AC&checkInDate=" + future(44) + "&checkOutDate=" + future(45) + "&numberOfGuests=2"
  await login(page, "9801111306", selection)
  await expect(page).toHaveURL(origin + selection)
  await context.clearCookies()
  await login(page, "9801111306", "/booking/%2e%2e/admin")
  await expect(page).toHaveURL(origin + "/")
  await page.route(url => url.pathname === "/_next/image" && url.searchParams.get("url") === "/images/hotel/guest-room.jpeg",
    route => route.fulfill({ status: 404 }))
  await page.reload()
  await expect(page.getByRole("img", { name: "Photo unavailable: Guest room at The Grand Hotel Chaman" })).toBeVisible()
  await page.screenshot({ path: artifacts + "/after-missing-image.png" })
})
