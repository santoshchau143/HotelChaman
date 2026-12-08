import { HOTEL_POLICY } from "../config/hotel-policy.js"
import { createHash, randomBytes } from "node:crypto"

export class AppError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}
export function check(condition, message, status = 400, code) {
  if (!condition) throw new AppError(status, message, code)
}
export function fields(input, allowed) {
  check(input && typeof input === "object" && !Array.isArray(input), "Invalid input.")
  check(Object.keys(input).every(key => allowed.includes(key)), "Unsupported input field.")
  return input
}
export function string(value, name, min = 1, max = 100) {
  check(typeof value === "string" && value.trim().length >= min && value.trim().length <= max, `Enter a valid ${name}.`)
  return value.trim()
}
export function integer(value, name, min, max) {
  const parsed = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value
  check(Number.isSafeInteger(parsed) && parsed >= min && parsed <= max, `Enter a valid ${name}.`)
  return parsed
}
export function option(value, options, name) {
  check(options.includes(value), `Select a valid ${name}.`)
  return value
}
export function bool(value, name) {
  check(typeof value === "boolean", `Enter a valid ${name}.`)
  return value
}
export function phoneNumber(value) {
  const compact = string(value, "Indian mobile number", 10, 22).replace(/[\s()-]/g, "")
  const match = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(compact)
  check(match, "Enter a valid Indian mobile number.")
  return "+91" + match[1]
}
export function emailAddress(value) {
  const email = string(value, "email address", 3, 254).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Enter a valid email address.")
  return email
}
export function passwordInput(value) {
  check(typeof value === "string" && value.length >= 12 && Buffer.byteLength(value) <= 72 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value), "Use 12 or more characters with uppercase, lowercase and a number (up to 72 bytes).")
  return value
}
export function passwordPair(password, confirmation) {
  check(password === confirmation, "Passwords must match.")
  return passwordInput(password)
}
export function objectId(value) {
  check(typeof value === "string" && /^[a-f0-9]{24}$/i.test(value), "Invalid record identifier.")
  return value
}
export function calendarDate(value) {
  check(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value), "Choose a valid calendar date.")
  const date = new Date(value + "T00:00:00.000Z")
  check(Number.isFinite(+date) && date.toISOString().slice(0, 10) === value, "Choose a valid calendar date.")
  return date
}
export const hotelToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: HOTEL_POLICY.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
export function stay(input, now = new Date()) {
  const checkInDate = calendarDate(input.checkInDate)
  const checkOutDate = calendarDate(input.checkOutDate)
  const numberOfNights = (+checkOutDate - +checkInDate) / 86400000
  check(checkInDate >= calendarDate(hotelToday(now)), "Check-in cannot be in the past.")
  check(checkInDate <= new Date(+calendarDate(hotelToday(now)) + 366 * 86400000), "Choose a check-in within the next year.")
  check(numberOfNights >= HOTEL_POLICY.minimumNights && numberOfNights <= 30, "Choose a stay of 1 to 30 nights with checkout after check-in.")
  return { checkInDate, checkOutDate, numberOfNights, numberOfGuests: integer(input.numberOfGuests, "guest count", 1, 100) }
}
export const overlaps = (a, b) => a.checkInDate < b.checkOutDate && a.checkOutDate > b.checkInDate
export function price(nights, perNight, taxBasisPoints = 0) {
  const subtotal = integer(nights, "night count", 1, 30) * integer(perNight, "nightly price", 1, 100000000)
  const taxInPaise = Math.round(subtotal * integer(taxBasisPoints, "tax rate", 0, 10000) / 10000)
  return { subtotal, taxInPaise, totalAmountInPaise: subtotal + taxInPaise }
}
export const reference = prefix => prefix + "-" + randomBytes(8).toString("hex").toUpperCase()
export const hash = value => createHash("sha256").update(value).digest("hex")
export const safeRegex = value => new RegExp(value.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), "i")
export const imagePath = value => {
  check(typeof value === "string" && /^\/images\/(?:logo|hotel|rooms|services|gallery)\/[a-z0-9-]+\.(?:jpeg|jpg|png|webp|svg)$/.test(value), "Use a local hotel image path.")
  return value
}

