import { endpoint, ok } from "@/lib/http"
import { Service } from "@/models"

export const runtime = "nodejs"
export const GET = endpoint(async () => ok(await Service.find({ isActive: true }).select("slug name description images displayOrder priceInPaise").sort({ displayOrder: 1 }).lean()))

