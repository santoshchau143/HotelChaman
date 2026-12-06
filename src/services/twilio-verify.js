import twilio from "twilio"
import { AppError, check } from "../lib/validation.js"

function configuration(env) {
  const { TWILIO_ACCOUNT_SID: account, TWILIO_AUTH_TOKEN: token, TWILIO_VERIFY_SERVICE_SID: service } = env
  if (/^AC[\da-f]{32}$/i.test(account || "") && /^[a-z\d]{32}$/i.test(token || "") && /^VA[\da-f]{32}$/i.test(service || "")) {
    return { account, token, service }
  }
}

export function twilioVerify(env = process.env, createClient = twilio) {
  function service() {
    const config = configuration(env)
    check(config, "SMS verification is temporarily unavailable.", 503, "OTP_UNAVAILABLE")
    const client = createClient(config.account, config.token, { timeout: 8000, autoRetry: false, logLevel: "error" })
    return { api: client.verify.v2.services(config.service), sid: config.service }
  }
  function providerError(error) {
    if (error?.status === 429 || [20429, 60202, 60203, 60410].includes(error?.code)) {
      throw new AppError(429, "SMS verification is limited. Please try again later.", "OTP_LIMITED")
    }
    throw new AppError(503, "SMS verification is temporarily unavailable.", "OTP_UNAVAILABLE")
  }
  return {
    available: () => Boolean(configuration(env)),
    async start(phone) {
      const target = service()
      let response
      try { response = await target.api.verifications.create({ to: phone, channel: "sms" }) }
      catch (error) { providerError(error) }
      check(response?.status === "pending" && response.channel === "sms" && response.to === phone &&
        response.serviceSid === target.sid && /^VE[\da-f]{32}$/i.test(response.sid),
      "SMS verification is temporarily unavailable.", 503, "OTP_UNAVAILABLE")
      return response.sid
    },
    async verify(phone, sid, code) {
      const target = service()
      let response
      try { response = await target.api.verificationChecks.create({ verificationSid: sid, code }) }
      catch (error) {
        if (error?.status === 404) return false
        providerError(error)
      }
      return response?.status === "approved" && response.sid === sid && response.serviceSid === target.sid && response.to === phone
    }
  }
}

export const smsVerification = twilioVerify()
