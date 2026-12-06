import { body, clientKey, endpoint, ok } from "@/lib/http"
import { login, publicAccount, sessionCookie } from "@/services/auth"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await login("admin", await body(request), clientKey(request))
  return sessionCookie(ok(publicAccount(account)), "admin", account)
})

