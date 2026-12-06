import { randomBytes } from "node:crypto"
import { assertTestUri } from "../../src/lib/db.js"

export function isolatedTestEnvironment(suffix, appUrl) {
  const base = assertTestUri(process.env.TEST_MONGODB_URI || "mongodb://localhost:27017/grand_hotel_chaman_test")
  const root = base.slice(0, base.lastIndexOf("/") + 1)
  return {
    MONGODB_URI: assertTestUri(root + "grand_hotel_chaman_test_" + suffix + randomBytes(4).toString("hex")),
    APP_URL: appUrl, NODE_ENV: "development", NETLIFY: "",
    JWT_SECRET: randomBytes(48).toString("hex"), OTP_SECRET: randomBytes(48).toString("hex"),
    GMAIL_SMTP_USER: "", GMAIL_SMTP_APP_PASSWORD: "", TWILIO_ACCOUNT_SID: "", TWILIO_AUTH_TOKEN: "", TWILIO_MESSAGING_SERVICE_SID: "",
    RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", RAZORPAY_WEBHOOK_SECRET: ""
  }
}

