import { body, endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { guestStatus } from "@/services/admin"

export const runtime = "nodejs"
export const PATCH = endpoint(async (request, { id }) => {
  await sessionAccount(request, "admin")
  return ok(await guestStatus(id, await body(request)))
})

