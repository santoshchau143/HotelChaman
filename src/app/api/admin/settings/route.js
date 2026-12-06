import { body, endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { hotelSettings, saveSettings } from "@/services/admin"

export const runtime = "nodejs"
export const GET = endpoint(async request => {
  await sessionAccount(request, "admin")
  return ok(await hotelSettings())
})
export const PATCH = endpoint(async request => {
  await sessionAccount(request, "admin")
  return ok(await saveSettings(await body(request)))
})

