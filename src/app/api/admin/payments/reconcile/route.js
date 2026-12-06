import { body, endpoint, ok } from "@/lib/http"
import { check, fields } from "@/lib/validation"
import { limit, sessionAccount } from "@/services/auth"
import { publicBooking } from "@/services/booking"
import { reconcilePayment } from "@/services/razorpay"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const admin = await sessionAccount(request, "admin")
  await limit("payment-admin-reconcile", admin._id, 40, 900)
  const { paymentId } = fields(await body(request), ["paymentId"])
  const booking = await reconcilePayment(paymentId)
  check(booking, "The payment could not be matched to a booking.", 404)
  return ok(publicBooking(booking))
})

