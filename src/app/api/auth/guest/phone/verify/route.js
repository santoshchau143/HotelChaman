import { body, clientKey, endpoint, ok } from "@/lib/http"
import { sessionAccount, sessionCookie } from "@/services/auth"
import { verifyOtp } from "@/services/otp"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  const result = await verifyOtp(await body(request), clientKey(request), account)
  const response = ok({ verified: result.verified })
  return result.account ? sessionCookie(response, "guest", result.account) : response
})

