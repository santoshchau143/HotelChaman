import bcrypt from "bcryptjs"
import nodemailer from "nodemailer"
import { createHmac, randomBytes, randomInt } from "node:crypto"
import { OTPChallenge, RateLimit } from "../models/index.js"
import { accountLookup, accountModel, limit } from "./auth.js"
import { AppError, check, fields, hash, option, passwordPair, string } from "../lib/validation.js"

const attemptsAllowed = 5
const codeLifetime = 5 * 60 * 1000
const grantLifetime = 10 * 60 * 1000
const token = () => randomBytes(32).toString("hex")
async function waitBetweenCodes(type, account) {
  const key = "otp-resend:" + type + ":" + hash(String(account))
  const now = new Date()
  try {
    await RateLimit.updateOne({ key, expiresAt: { $lte: now } }, {
      $set: { count: 1, expiresAt: new Date(+now + 60000) }
    }, { upsert: true })
  } catch (error) {
    if (error.code !== 11000) throw error
    throw new AppError(429, "Wait one minute before requesting another code.")
  }
}

function digest(challenge, purpose, value) {
  const secret = process.env.OTP_SECRET
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("OTP secret is not configured.")
  return createHmac("sha256", secret).update(`${challenge}:${purpose}:${value}`).digest("hex")
}
const provider = {
  available(channel) {
    return channel === "email"
      ? Boolean(process.env.GMAIL_SMTP_USER && process.env.GMAIL_SMTP_APP_PASSWORD)
      : Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_MESSAGING_SERVICE_SID)
  },
  async send(channel, destination, code) {
    const message = `Your Grand Hotel Chaman verification code is ${code}. It expires in five minutes.`
    if (channel === "email") {
      const user = process.env.GMAIL_SMTP_USER
      const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: process.env.GMAIL_SMTP_APP_PASSWORD },
        connectionTimeout: 7000, greetingTimeout: 7000, socketTimeout: 10000
      })
      await transporter.sendMail({ from: user, to: destination, subject: "Grand Hotel Chaman verification code", text: message })
      return
    }
    const sid = process.env.TWILIO_ACCOUNT_SID
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST", signal: AbortSignal.timeout(9000),
      headers: { Authorization: "Basic " + Buffer.from(sid + ":" + process.env.TWILIO_AUTH_TOKEN).toString("base64") },
      body: new URLSearchParams({ To: destination, Body: message, MessagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID })
    })
    if (!response.ok) throw new Error("SMS delivery failed.")
  }
}
export async function requestOtp(input, client, current = null, delivery = provider) {
  fields(input, current ? [] : ["accountType", "identifier", "channel"])
  const accountType = current ? "guest" : option(input.accountType, ["guest", "admin"], "account type")
  const channel = accountType === "guest" ? "sms" : option(input.channel, ["sms", "email"], "verification channel")
  if (accountType === "guest" && input.channel !== undefined) option(input.channel, ["sms"], "verification channel")
  const purpose = current ? "PHONE_VERIFY" : "RECOVERY"
  await limit("otp-source", client, 35, 900)
  const lookup = current ? { _id: current._id } : accountLookup(accountType, input.identifier)
  await limit("otp-destination-" + accountType, Object.values(lookup)[0], 4, 3600)
  check(delivery.available(channel), "Verification delivery is temporarily unavailable.", 503)
  const account = await accountModel(accountType).findOne({ ...lookup, isActive: true }).lean()
  await waitBetweenCodes(accountType, account?._id ?? Object.values(lookup)[0])
  if (account) await limit("otp-account-" + accountType, account._id, 4, 3600)
  const challengeId = token()
  const code = randomInt(0, 1000000).toString().padStart(6, "0")
  const challenge = await OTPChallenge.create({
    accountId: account?._id, accountType, purpose, channel, challengeId, sessionVersion: account?.sessionVersion,
    otpDigest: digest(challengeId, purpose, code), expiresAt: new Date(Date.now() + codeLifetime)
  })
  if (account) {
    try {
      await delivery.send(channel, channel === "email" ? account.email : account.phone, code)
    } catch {
      // Preserve the same public response regardless of whether an account exists.
      await OTPChallenge.updateOne({ _id: challenge._id }, { $set: { consumedAt: new Date() } })
    }
  }
  return { challengeId, message: "If the account and delivery channel are available, a code will arrive shortly." }
}
export async function verifyOtp(input, client, current = null) {
  fields(input, ["challengeId", "code"])
  await limit("otp-verification-source", client, 70, 900)
  const challengeId = string(input.challengeId, "challenge", 64, 64)
  check(typeof input.code === "string" && /^\d{6}$/.test(input.code), "Enter the six-digit verification code.")
  const purpose = current ? "PHONE_VERIFY" : "RECOVERY"
  const now = new Date()
  const gate = { challengeId, purpose, expiresAt: { $gt: now }, consumedAt: null, attempts: { $lt: attemptsAllowed } }
  if (current) Object.assign(gate, { accountId: current._id, accountType: "guest", sessionVersion: current.sessionVersion })
  const grant = token()
  const set = purpose === "RECOVERY" ? {
    consumedAt: now, resetDigest: digest(challengeId, "RESET", grant),
    resetExpiresAt: new Date(+now + grantLifetime), expiresAt: new Date(+now + grantLifetime)
  } : { consumedAt: now }
  const record = await OTPChallenge.findOneAndUpdate({
    ...gate, accountId: current?._id ?? { $type: "objectId" }, otpDigest: digest(challengeId, purpose, input.code)
  }, { $set: set }, { returnDocument: "after" }).lean()
  if (!record) {
    await OTPChallenge.updateOne(gate, { $inc: { attempts: 1 } })
    throw new AppError(400, "The code is invalid, expired, or already used.")
  }
  if (current) {
    const result = await accountModel("guest").updateOne({ _id: current._id, sessionVersion: current.sessionVersion, isActive: true }, { $set: { phoneVerifiedAt: now } })
    check(result.matchedCount, "Sign in again and request a new code.", 401)
    return { verified: true }
  }
  return { grant }
}
export async function resetPassword(input, client) {
  fields(input, ["challengeId", "grant", "password", "confirmPassword"])
  await limit("password-reset-source", client, 40, 900)
  const challengeId = string(input.challengeId, "challenge", 64, 64)
  const grant = string(input.grant, "reset grant", 64, 64)
  const password = passwordPair(input.password, input.confirmPassword)
  const record = await OTPChallenge.findOne({
    challengeId, purpose: "RECOVERY", resetDigest: digest(challengeId, "RESET", grant),
    resetExpiresAt: { $gt: new Date() }, resetConsumedAt: null
  }).lean()
  check(record, "The reset grant is invalid or expired.")
  const passwordHash = await bcrypt.hash(password, 12)
  check(record.resetExpiresAt > new Date(), "The reset grant has expired.")
  const changed = await accountModel(record.accountType).updateOne({
    _id: record.accountId, isActive: true, sessionVersion: record.sessionVersion
  }, { $set: { passwordHash, [record.channel === "email" ? "emailVerifiedAt" : "phoneVerifiedAt"]: new Date() }, $inc: { sessionVersion: 1 } })
  check(changed.modifiedCount === 1, "The reset grant has expired or was already used.")
  await OTPChallenge.updateOne({ _id: record._id }, { $set: { resetConsumedAt: new Date() }, $unset: { resetDigest: 1 } })
  return { reset: true }
}

