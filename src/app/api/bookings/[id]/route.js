import { endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { findBooking, publicBooking } from "@/services/booking"

export const runtime = "nodejs"
export const GET = endpoint(async (request, { id }) => {
  const account = await sessionAccount(request, "guest")
  return ok(publicBooking(await findBooking(id, account._id)))
})

