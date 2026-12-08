import { expect, test } from "@playwright/test"
import { mkdir, writeFile } from "node:fs/promises"
import { hotelToday } from "../../src/lib/validation.js"

const widths = [320, 375, 390, 768, 1024, 1440, 1920]
const origin = "http://127.0.0.1:3101"
const evidence = process.env.CHAMAN_TEST_ARTIFACTS
const date = days => new Date(Date.parse(hotelToday() + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10)

let restaurantToRestore

async function signInAdmin(request) {
  const session = await request.post("/api/auth/admin/login", {
    data: { identifier: "browser-admin@example.test", password: "BrowserAdmin123!" }, headers: { origin }
  })
  expect(session.ok()).toBeTruthy()
}

async function setRestaurantActive(request, id, isActive) {
  const result = await request.patch("/api/admin/services/" + id, { data: { isActive }, headers: { origin } })
  expect(result.ok()).toBeTruthy()
}

test.beforeAll(async ({ request }) => {
  await signInAdmin(request)
  const response = await request.get("/api/admin/services?search=Restaurant")
  expect(response.ok()).toBeTruthy()
  const restaurant = (await response.json()).data.items.find(service => service.slug === "restaurant")
  expect(restaurant).toBeDefined()
  if (!restaurant.isActive) {
    await setRestaurantActive(request, restaurant._id, true)
    restaurantToRestore = restaurant._id
  }
})

test.afterAll(async ({ request }) => {
  if (!restaurantToRestore) return
  await signInAdmin(request)
  await setRestaurantActive(request, restaurantToRestore, false)
  restaurantToRestore = undefined
})

async function expectNoOverflow(page, width) {
  await page.setViewportSize({ width, height: 920 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
}

test("Dining & Events cards align and the services CTA has a centered 30px gap", async ({ page }) => {
  await page.goto("/")
  const dining = page.getByRole("region", { name: "Dining & Events" })
  const grid = dining.locator(".service-grid")
  const link = dining.getByRole("link", { name: "View All Services" })
  await expect(grid.getByRole("article")).toHaveCount(6)
  const measurements = []
  for (const width of widths) {
    await expectNoOverflow(page, width)
    const layout = await dining.evaluate(section => {
      const grid = section.querySelector(".service-grid")
      const button = section.querySelector(".services-cta a")
      const gridBox = grid.getBoundingClientRect()
      const box = button.getBoundingClientRect()
      const { left, width } = section.getBoundingClientRect()
      const rows = new Map()
      for (const card of grid.children) {
        const bounds = card.getBoundingClientRect()
        if (!rows.has(bounds.top)) rows.set(bounds.top, [])
        rows.get(bounds.top).push({
          height: bounds.height,
          actionTop: card.querySelector(".card-actions").getBoundingClientRect().top
        })
      }
      return {
        gap: box.top - gridBox.bottom, centerError: box.left + box.width / 2 - left - width / 2,
        rows: [...rows.values()]
      }
    })
    expect(layout.gap).toBe(30)
    expect(Math.abs(layout.centerError)).toBeLessThanOrEqual(.5)
    expect(layout.rows[0]).toHaveLength(width < 590 ? 1 : width < 950 ? 2 : 3)
    for (const row of layout.rows) {
      expect(Math.max(...row.map(card => card.height)) - Math.min(...row.map(card => card.height))).toBeLessThanOrEqual(.5)
      expect(Math.max(...row.map(card => card.actionTop)) - Math.min(...row.map(card => card.actionTop))).toBeLessThanOrEqual(.5)
    }
    measurements.push({ width, ...layout })
  }
  if (evidence) {
    await mkdir(evidence, { recursive: true })
    await writeFile(evidence + "/service-cta-measurements.json", JSON.stringify(measurements, null, 2) + "\n")
  }
  await link.focus()
  await expect(link).toHaveCSS("outline-style", "solid")
  await expect(link).toHaveCSS("outline-width", "3px")
  await link.hover()
  await expect(link).toHaveCSS("translate", "0px -3px")
  await expect(link.locator(".button-arrow")).toHaveCSS("translate", "4px")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(link).toHaveCSS("translate", "none")
  await expect(link).toHaveCSS("transition-duration", "0s")
  await expect(link.locator(".button-arrow")).toHaveCSS("translate", "none")
  await link.press("Enter")
  await expect(page).toHaveURL(/\/services$/)
  await expect(page.getByRole("heading", { name: "Hotel services" })).toBeVisible()
})

test("mobile menu follows keyboard order and the public forms expose invalid fields", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 920 })
  await page.goto("/")
  const menu = page.getByRole("button", { name: "Open menu" })
  await menu.focus()
  await menu.press("Enter")
  await expect(menu).toHaveCount(0)
  const expanded = page.getByRole("button", { name: "Close menu" })
  await expect(expanded).toHaveAttribute("aria-expanded", "true")
  await page.keyboard.press("Tab")
  const nav = page.getByRole("navigation", { name: "Main navigation" })
  await expect(nav.getByRole("link").first()).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(menu).toBeFocused()
  await expect(nav).toBeHidden()
  await menu.click()
  await nav.getByRole("link", { name: "Rooms", exact: true }).click()
  await expect(menu).toHaveAttribute("aria-expanded", "false")
  await expect(page).toHaveURL(/\/rooms$/)
  await page.goto("/booking")
  await page.getByRole("button", { name: "Search Availability" }).click()
  const arrival = page.getByLabel("Check-in", { exact: true })
  await expect(arrival).toBeFocused()
  expect(await arrival.evaluate(element => element.validationMessage)).not.toBe("")
  await expect(arrival).toHaveCSS("border-top-color", "rgb(132, 45, 36)")
  await expectNoOverflow(page, 320)
})

test("room loading, selected indicator, image fallback and independent service cart states", async ({ page }) => {
  let sendAvailability
  const hold = new Promise(resolve => { sendAvailability = resolve })
  await page.route("**/api/rooms/availability?**", async route => {
    await hold
    await route.continue()
  })
  try {
    await page.goto("/booking?" + new URLSearchParams({ checkInDate: date(40), checkOutDate: date(41), roomType: "AC", numberOfGuests: "2" }), { waitUntil: "commit" })
    await expect(page.getByRole("status", { name: "Searching availability" })).toBeVisible()
  } finally {
    sendAvailability()
  }
  await page.getByRole("button", { name: "Select Room", exact: true }).click()
  const room = page.getByRole("radio", { name: /^Room / }).first()
  const name = await room.getAttribute("aria-label")
  const card = page.locator(".room-option").filter({ has: page.getByRole("radio", { name, exact: true }) })
  await room.check()
  await expect(card.getByText("Selected", { exact: true })).toBeVisible()
  await expect(room).toBeChecked()
  await expect(card).toHaveCSS("border-top-color", "rgb(201, 164, 92)")
  for (const width of widths) await expectNoOverflow(page, width)
  await page.goto("/services/cart")
  await expect(page.getByText("Your service cart is empty.")).toBeVisible()
  await page.getByRole("link", { name: "Continue Browsing Services" }).click()
  const restaurant = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Restaurant", exact: true }) })
  await restaurant.getByRole("button", { name: "Add to Service Cart" }).click()
  await expect(restaurant.getByRole("button", { name: "Added to Service Cart" })).toBeDisabled()
  await page.getByRole("link", { name: "Service Cart (1)" }).click()
  await page.getByRole("button", { name: "Remove Restaurant" }).click()
  await expect(page.getByRole("status").filter({ hasText: "Restaurant removed" })).toBeVisible()
  await expect(page.getByText("Your service cart is empty.")).toBeVisible()
  await page.route(/\/_next\/image\?.*exterior/i, route => route.abort())
  await page.goto("/contact")
  await expect(page.getByRole("img", { name: "Photo unavailable: Outdoor space at the hotel" })).toBeVisible()
})

test("administrator dashboard and record views remain readable across seven widths", async ({ page }) => {
  await signInAdmin(page.request)
  for (const [route, heading] of [["dashboard", "Dashboard"], ["rooms", "Rooms"], ["services", "Services"], ["bookings", "Bookings"], ["payments", "Payments"], ["enquiries", "Enquiries"], ["notifications", "Notifications"]]) {
    await page.goto("/admin/" + route)
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible()
    await expect(page.locator(".skeleton")).toHaveCount(0)
    for (const width of widths) await expectNoOverflow(page, width)
  }
})
