import assert from "node:assert/strict"
import test from "node:test"
import { twilioVerify } from "../../src/services/twilio-verify.js"

const env = {
  TWILIO_ACCOUNT_SID: "AC" + "a".repeat(32),
  TWILIO_AUTH_TOKEN: "e".repeat(32),
  TWILIO_VERIFY_SERVICE_SID: "VA" + "b".repeat(32)
}
const sid = "VE" + "d".repeat(32)
const phone = "+919000009000"
const fixture = { sid, to: phone, serviceSid: env.TWILIO_VERIFY_SERVICE_SID }

function adapter(verifications, verificationChecks) {
  return twilioVerify(env, (_user, _auth, options) => {
    assert.equal(options.timeout, 8000)
    assert.equal(options.autoRetry, false)
    assert.equal(options.logLevel, "error")
    return { verify: { v2: { services: service => {
      assert.equal(service, env.TWILIO_VERIFY_SERVICE_SID)
      return { verifications: { create: verifications }, verificationChecks: { create: verificationChecks } }
    } } } }
  })
}

test("Twilio Verify v2 starts SMS and checks the exact provider verification", async () => {
  const sms = adapter(async input => {
    assert.deepEqual(input, { to: phone, channel: "sms" })
    return { ...fixture, status: "pending", channel: "sms" }
  }, async input => {
    assert.deepEqual(input, { verificationSid: sid, code: "174602" })
    return { ...fixture, status: "approved" }
  })
  assert.equal(await sms.start(phone), sid)
  assert.equal(await sms.verify(phone, sid, "174602"), true)
})

test("Twilio Verify fails closed on missing settings, Messaging SID, timeout and mismatched response", async () => {
  const never = () => assert.fail("Unconfigured provider must never build a client")
  assert.equal(twilioVerify({}, never).available(), false)
  assert.equal(twilioVerify({ ...env, TWILIO_VERIFY_SERVICE_SID: "MG" + "b".repeat(32) }, never).available(), false)
  await assert.rejects(twilioVerify({}, never).start(phone), { code: "OTP_UNAVAILABLE" })
  const timeout = adapter(async () => { throw new Error("private transport details") }, async () => ({ ...fixture, to: "+919000009001", status: "approved" }))
  await assert.rejects(timeout.start(phone), { code: "OTP_UNAVAILABLE", message: "SMS verification is temporarily unavailable." })
  assert.equal(await timeout.verify(phone, sid, "174602"), false)
  const expired = adapter(async () => { throw { status: 429 } }, async () => { throw { status: 404 } })
  await assert.rejects(expired.start(phone), { code: "OTP_LIMITED" })
  assert.equal(await expired.verify(phone, sid, "174602"), false)
})
