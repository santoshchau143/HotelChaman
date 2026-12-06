import { body, clientKey, endpoint, ok } from "@/lib/http"
import { requestOtp } from "@/services/otp"

export const runtime = "nodejs"
export const POST = endpoint(async request => ok(await requestOtp(await body(request), clientKey(request))))

