import { body, endpoint, ok, query } from "@/lib/http"
import { adminList, saveService } from "@/services/admin"
import { sessionAccount } from "@/services/auth"

export const runtime = "nodejs"
export const GET = endpoint(async request => {
  await sessionAccount(request, "admin")
  return ok(await adminList("services", query(request)))
})
export const POST = endpoint(async request => {
  await sessionAccount(request, "admin")
  return ok(await saveService(await body(request)), 201)
})
