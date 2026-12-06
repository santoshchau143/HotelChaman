import { body, clientKey, endpoint, ok } from "@/lib/http"
import { publicAccount, registerGuest, sessionCookie } from "@/services/auth"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  const account = await registerGuest(await body(request), clientKey(request))
  return sessionCookie(ok(publicAccount(account), 201), "guest", account)
})


