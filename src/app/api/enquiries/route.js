import { body, clientKey, endpoint, ok } from "@/lib/http"
import { sessionAccount } from "@/services/auth"
import { submitEnquiry } from "@/services/enquiries"

export const runtime = "nodejs"
export const POST = endpoint(async request => ok(await submitEnquiry(
  await body(request), await sessionAccount(request, "guest", false), clientKey(request)
), 201))

