import { endpoint, ok } from "@/lib/http"
import { publicSettings } from "@/lib/public-content"
import { razorpayReady } from "@/services/razorpay"

export const runtime = "nodejs"
export const GET = endpoint(async () => ok({ ...await publicSettings(), onlinePaymentsAvailable: razorpayReady() }))

