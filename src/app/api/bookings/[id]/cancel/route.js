import { body, endpoint, ok } from "@/lib/http"
import { fields } from "@/lib/validation"
import { sessionAccount } from "@/services/auth"
import { findBooking, publicBooking, transitionBooking } from "@/services/booking"

export const runtime = "nodejs"
export const POST = endpoint(async (request, { id }) => {
  const account = await sessionAccount(request, "guest")
  const { reason } = fields(await body(request), ["reason"])
  return ok(publicBooking(await transitionBooking(await findBooking(id, account._id), "CANCELLED", reason, true)))
})

