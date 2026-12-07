import { endpoint, ok } from "@/lib/http"
import { hasSessionCookie, publicAccount, sessionAccount } from "@/services/auth"

export const runtime = "nodejs"
const optionalLookup = request => new URL(request.url).searchParams.get("optional") === "1"

const readSession = endpoint(async request => {
  const optional = optionalLookup(request)
  const account = await sessionAccount(request, "guest", !optional)
  if (!optional) return ok(publicAccount(account))
  return ok({ account: account ? publicAccount(account) : null, expired: !account })
})

export function GET(request) {
  if (optionalLookup(request) && !hasSessionCookie(request, "guest")) {
    return ok({ account: null, expired: false })
  }
  return readSession(request)
}

