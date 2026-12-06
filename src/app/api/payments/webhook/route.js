import { boundedText, endpoint, ok } from "@/lib/http"
import { handleWebhook } from "@/services/razorpay"

export const runtime = "nodejs"
export const POST = endpoint(async request => ok(await handleWebhook(
  await boundedText(request, 65536), request.headers.get("x-razorpay-signature")
)), { webhook: true })

