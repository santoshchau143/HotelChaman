import { body, endpoint, ok } from "@/lib/http"
import { limit, sessionAccount } from "@/services/auth"
import { verifyCheckout } from "@/services/razorpay"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  await limit("payment-verify", account._id, 35, 900)
  return ok(await verifyCheckout(account, await body(request)))
})

