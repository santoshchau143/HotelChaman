import { body, clientKey, endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { phoneOtpStatus, requestOtp } from "@/services/otp"

export const runtime = "nodejs"
export const GET = endpoint(async request => ok(await phoneOtpStatus(await sessionAccount(request, "guest"),
  "guest", request.nextUrl.searchParams.get("change") === "1")))
export const POST = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  return ok(await requestOtp(await body(request), clientKey(request), account))
})

