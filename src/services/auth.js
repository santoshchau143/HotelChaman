import { randomUUID } from "node:crypto"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { Guest, Admin, RateLimit, RevokedSession } from "../models/index.js"
import { check, emailAddress, fields, hash, passwordPair, phoneNumber, string } from "../lib/validation.js"

const accountModels = { guest: Guest, admin: Admin }
const cookieNames = { guest: "chaman_guest", admin: "chaman_admin" }
const DUMMY_PASSWORD_HASH = "$2b$12$3EUwacjlllpddA4wNGwf..KPXaYviDvh90gQ2upRsWpFcW.jKYyCO"
const jwtSecret = () => {
  const value = process.env.JWT_SECRET
  if (!value || Buffer.byteLength(value) < 32) throw new Error("JWT secret is not configured.")
  return value
}
export function accountModel(type) {
  check(Object.hasOwn(accountModels, type), "Invalid account type.")
  return accountModels[type]
}
export function accountLookup(type, identifier) {
  return type === "admin" && typeof identifier === "string" && identifier.includes("@")
    ? { email: emailAddress(identifier) }
    : { phone: phoneNumber(identifier) }
}
export function publicAccount(account) {
  const { _id, fullName, phone, email, phoneVerifiedAt, emailVerifiedAt, isActive, role, createdAt } = account
  return { _id, fullName, phone, email, phoneVerifiedAt, emailVerifiedAt, isActive, role, createdAt }
}
export async function limit(scope, identifier, max, windowSeconds) {
  const bucket = Math.floor(Date.now() / (windowSeconds * 1000))
  const key = scope + ":" + hash(String(identifier)) + ":" + bucket
  const expiresAt = new Date((bucket + 2) * windowSeconds * 1000)
  let result
  try {
    result = await RateLimit.findOneAndUpdate({ key }, { $inc: { count: 1 }, $setOnInsert: { expiresAt } }, { upsert: true, returnDocument: "after", setDefaultsOnInsert: false })
  } catch (error) {
    if (error.code !== 11000) throw error
    result = await RateLimit.findOneAndUpdate({ key }, { $inc: { count: 1 } }, { returnDocument: "after" })
  }
  check(result && result.count <= max, "Too many attempts. Please try again later.", 429)
}
export async function registerGuest(input, client) {
  fields(input, ["fullName", "phone", "password", "confirmPassword", "smsConsent"])
  jwtSecret()
  await limit("guest-registration", client, 30, 3600)
  const fullName = string(input.fullName, "full name", 2)
  const phone = phoneNumber(input.phone)
  await limit("guest-registration-phone", phone, 5, 3600)
  const passwordHash = await bcrypt.hash(passwordPair(input.password, input.confirmPassword), 12)
  return Guest.create({ fullName, phone, passwordHash, ...(input.smsConsent === true ? { smsConsentAt: new Date() } : {}) })
}
export async function login(type, input, client) {
  fields(input, ["identifier", "password"])
  jwtSecret()
  await limit("login-source-" + type, client, 70, 900)
  const lookup = accountLookup(type, input.identifier)
  await limit("login-account-" + type, Object.values(lookup)[0], 8, 900)
  check(typeof input.password === "string" && Buffer.byteLength(input.password) <= 72, "Invalid login details.", 401)
  const account = await accountModel(type).findOne(lookup).select("+passwordHash")
  const matches = await bcrypt.compare(input.password, account?.passwordHash || DUMMY_PASSWORD_HASH)
  check(matches && account?.isActive && (type !== "admin" || account.role === "ADMIN"), "Invalid login details.", 401)
  if (type === "admin") await Admin.updateOne({ _id: account._id }, { $set: { lastLoginAt: new Date() } })
  return account
}
export function signSession(type, account) {
  return jwt.sign({ accountType: type, version: account.sessionVersion }, jwtSecret(), {
    algorithm: "HS256", issuer: "grand-hotel-chaman", audience: type, subject: String(account._id),
    jwtid: randomUUID(), expiresIn: type === "admin" ? "4h" : "12h"
  })
}
export function verifySession(type, token) {
  const secret = jwtSecret()
  try {
    const value = jwt.verify(token, secret, { algorithms: ["HS256"], issuer: "grand-hotel-chaman", audience: type })
    return value.accountType === type && typeof value.sub === "string" && /^[a-f0-9]{24}$/i.test(value.sub)
      && Number.isInteger(value.version) && Number.isInteger(value.exp) ? value : null
  } catch { return null }
}
export const hasSessionCookie = (request, type) => Boolean(request.cookies.get(cookieNames[type])?.value)

export async function sessionAccount(request, type, required = true) {
  const token = request.cookies.get(cookieNames[type])?.value
  const claims = token ? verifySession(type, token) : null
  const revoked = claims && await RevokedSession.exists({ _id: hash(token) })
  const account = claims && !revoked ? await accountModel(type).findOne({
    _id: claims.sub, isActive: true, sessionVersion: claims.version, ...(type === "admin" ? { role: "ADMIN" } : {})
  }).lean() : null
  if (required) check(account, "Please sign in to continue.", 401, token ? "SESSION_EXPIRED" : undefined)
  return account
}
export async function revokeSession(request, type) {
  const token = request.cookies.get(cookieNames[type])?.value
  const claims = token && verifySession(type, token)
  if (!claims) return
  try {
    await RevokedSession.updateOne({ _id: hash(token) },
      { $setOnInsert: { expiresAt: new Date(claims.exp * 1000) } }, { upsert: true })
  } catch (error) {
    if (error.code !== 11000) throw error
  }
}
export function sessionCookie(response, type, account) {
  const secure = process.env.NODE_ENV === "production"
  response.cookies.set(cookieNames[type], account ? signSession(type, account) : "", {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: account ? (type === "admin" ? 14400 : 43200) : 0
  })
  return response
}
export async function changePassword(type, current, input) {
  fields(input, ["currentPassword", "password", "confirmPassword"])
  await limit("change-password", current._id, 8, 900)
  const next = passwordPair(input.password, input.confirmPassword)
  const previous = input.currentPassword
  check(typeof previous === "string" && Buffer.byteLength(previous) > 0 && Buffer.byteLength(previous) <= 72, "Enter your current password.")
  const account = await accountModel(type).findById(current._id).select("+passwordHash")
  check(account && await bcrypt.compare(previous, account.passwordHash), "Current password is incorrect.", 400)
  const result = await accountModel(type).findOneAndUpdate({ _id: account._id, isActive: true, sessionVersion: current.sessionVersion }, {
    $set: { passwordHash: await bcrypt.hash(next, 12) }, $inc: { sessionVersion: 1 }
  }, { returnDocument: "after" })
  check(result, "Please sign in again.", 401)
  return result
}

