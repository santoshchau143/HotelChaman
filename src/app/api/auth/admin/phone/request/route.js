import { body, clientKey, endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { phoneOtpStatus, requestOtp } from "@/services/otp"

export const runtime = "nodejs"
export const GET = endpoint(async request => ok(await phoneOtpStatus(await sessionAccount(request, "admin"), "admin")))
export const POST = endpoint(async request => ok(await requestOtp(await body(request), clientKey(request),
  await sessionAccount(request, "admin"), undefined, "admin")))
