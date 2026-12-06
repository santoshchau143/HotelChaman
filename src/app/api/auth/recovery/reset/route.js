import { body, clientKey, endpoint, ok } from "@/lib/http"
import { resetPassword } from "@/services/otp"

export const runtime = "nodejs"
export const POST = endpoint(async request => ok(await resetPassword(await body(request), clientKey(request))))

