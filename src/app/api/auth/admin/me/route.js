import { endpoint, ok } from "@/lib/http"
import { publicAccount, sessionAccount } from "@/services/auth"

export const runtime = "nodejs"
export const GET = endpoint(async request => ok(publicAccount(await sessionAccount(request, "admin"))))

