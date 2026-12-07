import { body, endpoint, ok, query } from "@/lib/http"
import { fields, integer } from "@/lib/validation"
import { sessionAccount } from "@/services/auth"
import { editGuestProfile, guestProfile } from "@/services/guest-profile"

export const runtime = "nodejs"

export const GET = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  const { bookings = "1", enquiries = "1" } = fields(query(request), ["bookings", "enquiries"])
  return ok(await guestProfile(account, integer(bookings, "booking page", 1, 100000), integer(enquiries, "enquiry page", 1, 100000)))
})

export const PATCH = endpoint(async request => {
  const account = await sessionAccount(request, "guest")
  return ok(await editGuestProfile(account, await body(request)))
})
