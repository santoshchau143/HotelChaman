import { endpoint, ok } from "@/lib/http"
import { check, string } from "@/lib/validation"
import { Service } from "@/models"

export const runtime = "nodejs"
export const GET = endpoint(async (_, { slug }) => {
  const service = await Service.findOne({ slug: string(slug, "service", 1, 80), isActive: true }).select("slug name description images priceInPaise").lean()
  check(service, "Service not found.", 404)
  return ok(service)
})

