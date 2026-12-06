import { body, endpoint, ok } from "@/lib/http"
import { limit, sessionAccount } from "@/services/auth"
import { createOrder } from "@/services/razorpay"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  await limit("payment-create-order", account._id, 35, 900)
  return ok(await createOrder(account, await body(request)))
})

