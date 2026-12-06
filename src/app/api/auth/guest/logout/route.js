import { endpoint, ok } from "@/lib/http"
import { revokeSession, sessionCookie } from "@/services/auth"

export const runtime = "nodejs"
export const POST = endpoint(async request => {
  await revokeSession(request, "guest")
  return sessionCookie(ok({ signedOut: true }), "guest", null)
})

