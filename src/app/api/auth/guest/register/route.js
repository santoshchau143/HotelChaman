import { body, clientKey, endpoint, ok } from "@/lib/http"
import { publicAccount, registerGuest, sessionCookie } from "@/services/auth"
import { requestOtp } from "@/services/otp"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await registerGuest(await body(request), clientKey(request))
  let verification
  try { verification = await requestOtp({}, clientKey(request), account) }
  catch (error) { verification = { error: error.code || "OTP_UNAVAILABLE" } }
  return sessionCookie(ok({ ...publicAccount(account), verification }, 201), "guest", account)
})


