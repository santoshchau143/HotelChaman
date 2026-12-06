import twilio from "twilio"
import { assertTestUri } from "../../src/lib/db.js"
import { mockVerify } from "./mock-verify.js"

assertTestUri(process.env.MONGODB_URI)
const mock = mockVerify()
const service = "VA" + "b".repeat(32)
if (process.env.NODE_ENV !== "development" || process.env.APP_URL !== "http://127.0.0.1:3101" ||
    process.env.TWILIO_VERIFY_SERVICE_SID !== service || process.env.TWILIO_ACCOUNT_SID !== "AC" + "a".repeat(32)) {
  throw new Error("Isolated Chromium and synthetic Twilio configuration required.")
}
const phones = new Map()
twilio.RequestClient.prototype.request = async function (options) {
  const path = new URL(options.uri)
  const data = options.data
  if (path.hostname !== "verify.twilio.com" || options.method.toLowerCase() !== "post") throw new Error("Fixture blocked external request.")
  if (path.pathname === "/v2/Services/" + service + "/Verifications" && data.Channel === "sms") {
    const sid = await mock.start(data.To)
    phones.set(sid, data.To)
    return { statusCode: 201, body: { sid, status: "pending", to: data.To, service_sid: service, channel: "sms" } }
  }
  if (path.pathname === "/v2/Services/" + service + "/VerificationCheck") {
    const phone = phones.get(data.VerificationSid)
    const passed = phone && await mock.verify(phone, data.VerificationSid, data.Code)
    return { statusCode: 200, body: { sid: data.VerificationSid, status: passed ? "approved" : "pending", to: phone, service_sid: service } }
  }
  throw new Error("Fixture blocked unsupported Twilio request.")
}
