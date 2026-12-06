import { endpoint, ok, query } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { adminList } from "@/services/admin"

export const runtime = "nodejs"
export const GET = endpoint(async request => {
  await sessionAccount(request, "admin")
  return ok(await adminList("notifications", query(request)))
})

