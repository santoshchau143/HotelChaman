import { body, endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { saveRoom } from "@/services/admin"

export const runtime = "nodejs"
export const PATCH = endpoint(async (request, { id }) => {
  await sessionAccount(request, "admin")
  return ok(await saveRoom(await body(request), id))
})

