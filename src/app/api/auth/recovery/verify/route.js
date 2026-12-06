import { body, clientKey, endpoint, ok } from "@/lib/http"
import { verifyOtp } from "@/services/otp"

export const runtime = "nodejs"
export const POST = endpoint(async request => ok(await verifyOtp(await body(request), clientKey(request))))

