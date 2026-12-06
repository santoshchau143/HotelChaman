import { body, clientKey, endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { requestOtp } from "@/services/otp"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  return ok(await requestOtp(await body(request), clientKey(request), account))
})

