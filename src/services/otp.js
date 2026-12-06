import bcrypt from "bcryptjs"
import { createHmac, randomBytes } from "node:crypto"
import { OTPChallenge, RateLimit } from "../models/index.js"
import { accountModel, limit } from "./auth.js"
import { AppError, check, fields, hash, option, passwordPair, phoneNumber } from "../lib/validation.js"
import { smsVerification } from "./twilio-verify.js"

const maxAttempts = 5
const lifetime = 600000
const cooldown = 60000
const operationWindow = 20000
const token = () => randomBytes(32).toString("hex")
const after = (now, ms) => new Date(+now + ms)
const availableSlot = now => ({ $or: [{ operationUntil: null }, { operationUntil: { $lte: now } }] })
const clearOperation = { operationId: 1, operationUntil: 1 }
const invalidCode = () => new AppError(400, "The code is invalid, expired, or already used.", "OTP_INVALID")
const unavailable = () => new AppError(503, "SMS verification is temporarily unavailable.", "OTP_UNAVAILABLE")
const verifiedAdmin = { role: "ADMIN", phoneVerifiedAt: { $type: "date" } }

function limitSetting(key, fallback, maximum) {
  const value = Number(process.env[key])
  return Number.isInteger(value) && value > 0 && value <= maximum ? value : fallback
}
async function waitBetweenCodes(phone) {
  const now = new Date()
  try {
    await RateLimit.updateOne({ key: "verify-resend:" + hash(phone), expiresAt: { $lte: now } },
      { $set: { count: 1, expiresAt: after(now, cooldown) } }, { upsert: true })
  } catch (error) {
    if (error.code !== 11000) throw error
    throw new AppError(429, "Wait one minute before requesting another code.", "OTP_COOLDOWN")
  }
}
function digest(challenge, grant) {
  const secret = process.env.OTP_SECRET
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("OTP secret is not configured.")
  return createHmac("sha256", secret).update(challenge + ":MOBILE_RESET:" + grant).digest("hex")
}
function codeId(value) {
  check(typeof value === "string" && /^[a-f\d]{64}$/.test(value), "Invalid verification request.")
  return value
}
const masked = phone => "+91 ••••••" + phone.slice(-4)
function view(record, phone = record.phone) {
  return {
    challengeId: record.challengeId, maskedPhone: masked(phone), expiresAt: record.codeExpiresAt, resendAt: record.resendAt,
    message: "If the registered mobile number is eligible, an SMS code will arrive shortly."
  }
}
async function recipient(input) {
  fields(input, ["accountType", "identifier", "channel"])
  const accountType = option(input.accountType, ["guest", "admin"], "account type")
  if (input.channel !== undefined) option(input.channel, ["sms"], "verification channel")
  const phone = phoneNumber(input.identifier)
  const account = await accountModel(accountType).findOne({
    phone, isActive: true, ...(accountType === "admin" ? verifiedAdmin : {})
  }).lean()
  return { account, accountType, phone }
}

async function decoy(accountType, phone, now) {
  const expiresAt = after(now, lifetime)
  const decoyKey = hash(accountType + ":" + phone)
  const resendAt = after(now, cooldown)
  const record = await OTPChallenge.findOneAndUpdate({ decoyKey, codeExpiresAt: { $gt: now } },
    { $set: { resendAt } }, { returnDocument: "after" }).lean() ||
    await OTPChallenge.create({ decoyKey, accountType, purpose: "RECOVERY", channel: "sms", challengeId: token(),
      codeExpiresAt: expiresAt, expiresAt, resendAt })
  return view(record, phone)
}

async function reserve(account, accountType, phone, operationId, now) {
  const owner = { accountId: account._id, accountType, purpose: "RECOVERY", boundPhone: account.phone, sessionVersion: account.sessionVersion }
  const started = {
    resendAt: after(now, cooldown), operationId, operationUntil: after(now, operationWindow),
    expiresAt: after(now, lifetime + operationWindow)
  }
  const previous = await OTPChallenge.findOneAndUpdate({
    ...owner, activePhone: phone, codeExpiresAt: { $gt: now }, consumedAt: null,
    attempts: { $lt: maxAttempts }, ...availableSlot(now)
  }, { $set: started }, { returnDocument: "after" }).lean()
  if (previous) return previous
  await OTPChallenge.updateOne({ activePhone: phone, expiresAt: { $lte: now } }, { $unset: { activePhone: 1 } })
  try {
    return await OTPChallenge.create({
      ...owner, ...started, activePhone: phone, phone, channel: "sms", challengeId: token(), codeExpiresAt: after(now, lifetime)
    })
  } catch (error) {
    if (error.code !== 11000) throw error
    return null
  }
}

export async function requestOtp(input, client, delivery = smsVerification) {
  await limit("verify-send-ip", client, limitSetting("OTP_SMS_IP_LIMIT", 20, 100), 3600)
  const { account, accountType, phone } = await recipient(input)
  if (!delivery.available() || !await OTPChallenge.collection.indexExists("one_verify_session_per_phone")) throw unavailable()
  await waitBetweenCodes(phone)
  await limit("verify-send-phone", phone, limitSetting("OTP_SMS_PHONE_LIMIT", 4, 10), 3600)
  const now = new Date()
  if (!account) return decoy(accountType, phone, now)
  const operationId = token()
  const record = await reserve(account, accountType, phone, operationId, now)
  if (!record) return decoy(accountType, phone, now)
  const gate = { _id: record._id, operationId }
  let providerSid
  try {
    providerSid = await delivery.start(phone)
    if (typeof providerSid !== "string" || !providerSid) throw unavailable()
  } catch {
    await OTPChallenge.updateOne(gate, { $unset: { ...clearOperation, providerSid: 1 } })
    return view(record)
  }
  await OTPChallenge.updateOne(gate, { $set: { providerSid }, $unset: clearOperation })
  return view(record)
}

export async function verifyOtp(input, client, delivery = smsVerification) {
  fields(input, ["challengeId", "code"])
  const challengeId = codeId(input.challengeId)
  check(typeof input.code === "string" && /^\d{6}$/.test(input.code), "Enter the six-digit verification code.")
  await limit("verify-check-ip", client, 60, 900)
  if (!delivery.available()) throw unavailable()
  const now = new Date()
  const operationId = token()
  const gate = { challengeId, purpose: "RECOVERY", codeExpiresAt: { $gt: now }, consumedAt: null,
    attempts: { $lt: maxAttempts }, providerSid: { $type: "string" }, ...availableSlot(now) }
  const record = await OTPChallenge.findOneAndUpdate(gate, {
    $inc: { attempts: 1 }, $set: { operationId, operationUntil: after(now, operationWindow) }
  }, { returnDocument: "after" }).lean()
  if (!record) throw invalidCode()
  const accountGate = {
    _id: record.accountId, isActive: true, phone: record.boundPhone, sessionVersion: record.sessionVersion,
    ...(record.accountType === "admin" ? verifiedAdmin : {})
  }
  const slot = { _id: record._id, operationId }
  const model = accountModel(record.accountType)
  try {
    if (!await model.exists(accountGate)) throw invalidCode()
    let approved
    try { approved = await delivery.verify(record.phone, record.providerSid, input.code) }
    catch { throw invalidCode() }
    if (approved !== true) throw invalidCode()
    const consumedAt = new Date()
    const grant = token()
    const resetExpiresAt = after(consumedAt, lifetime)
    const consumed = await OTPChallenge.updateOne({ ...slot, codeExpiresAt: { $gt: consumedAt }, consumedAt: null },
      { $set: { consumedAt, resetDigest: digest(challengeId, grant), resetExpiresAt, expiresAt: resetExpiresAt },
        $unset: { ...clearOperation, activePhone: 1 } })
    if (!consumed.modifiedCount) throw invalidCode()
    return { grant }
  } finally {
    await OTPChallenge.updateOne(slot, { $unset: clearOperation })
  }
}

export async function resetPassword(input, client, delivery = smsVerification) {
  fields(input, ["challengeId", "grant", "password", "confirmPassword"])
  await limit("password-reset-source", client, 40, 900)
  if (!delivery.available()) throw unavailable()
  const challengeId = codeId(input.challengeId)
  const grant = codeId(input.grant)
  const password = passwordPair(input.password, input.confirmPassword)
  const record = await OTPChallenge.findOne({
    challengeId, purpose: "RECOVERY", providerSid: { $type: "string" }, resetDigest: digest(challengeId, grant),
    resetExpiresAt: { $gt: new Date() }, resetConsumedAt: null
  }).lean()
  check(record, "The reset grant is invalid or expired.")
  const passwordHash = await bcrypt.hash(password, 12)
  check(record.resetExpiresAt > new Date(), "The reset grant has expired.")
  // The account version makes concurrent or interrupted reset requests single-use.
  const changed = await accountModel(record.accountType).updateOne({
    _id: record.accountId, isActive: true, phone: record.boundPhone, sessionVersion: record.sessionVersion,
    ...(record.accountType === "admin" ? verifiedAdmin : {})
  }, { $set: { passwordHash, phoneVerifiedAt: new Date() }, $inc: { sessionVersion: 1 } })
  check(changed.modifiedCount === 1, "The reset grant has expired or was already used.")
  await OTPChallenge.updateOne({ _id: record._id }, { $set: { resetConsumedAt: new Date() }, $unset: { resetDigest: 1 } })
  return { reset: true }
}
