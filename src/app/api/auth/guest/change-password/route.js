import { body, endpoint, ok } from "@/lib/http"
import { changePassword, publicAccount, sessionAccount, sessionCookie } from "@/services/auth"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const current = await sessionAccount(request, "guest")
  const account = await changePassword("guest", current, await body(request))
  return sessionCookie(ok(publicAccount(account)), "guest", account)
})

