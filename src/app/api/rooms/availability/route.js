import { endpoint, ok, query } from "@/lib/http"
import { availability } from "@/services/booking"

export const runtime = "nodejs"
export const GET = endpoint(async request => ok(await availability(query(request))))

