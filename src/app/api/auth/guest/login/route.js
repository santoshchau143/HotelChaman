import { body, clientKey, endpoint, ok } from "@/lib/http"
import { login, publicAccount, sessionCookie } from "@/services/auth"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await login("guest", await body(request), clientKey(request))
  return sessionCookie(ok(publicAccount(account)), "guest", account)
})

