import { body, endpoint, ok, query } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { adminList, saveRoom } from "@/services/admin"

export const runtime = "nodejs"
export const GET = endpoint(async request => {
  await sessionAccount(request, "admin")
  return ok(await adminList("rooms", query(request)))
})
export const POST = endpoint(async request => {
  await sessionAccount(request, "admin")
  return ok(await saveRoom(await body(request)), 201)
})

