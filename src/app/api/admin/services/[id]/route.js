import { body, endpoint, ok } from "@/lib/http"
import { saveService } from "@/services/admin"
import { sessionAccount } from "@/services/auth"

export const runtime = "nodejs"
export const PATCH = endpoint(async (request, { id }) => {
  await sessionAccount(request, "admin")
  return ok(await saveService(await body(request), id))
})
