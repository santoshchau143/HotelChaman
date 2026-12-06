import { NextResponse } from "next/server"
import { connectDB } from "./db.js"
import { AppError, check } from "./validation.js"

const privateHeaders = { "Cache-Control": "private, no-store" }
export function ok(data, status = 200) {
  return NextResponse.json({ data }, { status, headers: privateHeaders })
}
export function endpoint(handler, { webhook = false } = {}) {
  return async (request, context) => {
    try {
      if (!webhook && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        const expected = process.env.APP_URL && new URL(process.env.APP_URL).origin
        check(expected && request.headers.get("origin") === expected, "Request origin is not allowed.", 403)
      }
      await connectDB()
      return await handler(request, await context?.params)
    } catch (error) {
      if (error instanceof AppError) {
        return NextResponse.json({ error: error.message, ...(error.code ? { code: error.code } : {}) }, { status: error.status, headers: privateHeaders })
      }
      if (error.code === 11000) return NextResponse.json({ error: "This record already exists." }, { status: 409, headers: privateHeaders })
      console.error("Request failed", { method: request.method, error: error.name })
      return NextResponse.json({ error: "The service could not complete your request. Please try again." }, { status: 503, headers: privateHeaders })
    }
  }
}
export async function boundedText(request, limit = 24000) {
  check(request.body, "A request body is required.")
  const reader = request.body.getReader()
  const bytes = []
  let size = 0
  while (true) {
    const chunk = await reader.read()
    if (chunk.done) break
    size += chunk.value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw new AppError(413, "Request is too large.")
    }
    bytes.push(Buffer.from(chunk.value))
  }
  return Buffer.concat(bytes)
}
export async function body(request) {
  check(request.headers.get("content-type")?.split(";")[0].trim() === "application/json", "JSON content is required.", 415)
  const raw = await boundedText(request)
  try { return JSON.parse(raw.toString("utf8")) } catch { throw new AppError(400, "Invalid JSON.") }
}
export const query = request => Object.fromEntries(new URL(request.url).searchParams)
export function clientKey(request) {
  return process.env.NETLIFY === "true" ? request.headers.get("x-nf-client-connection-ip")?.slice(0, 70) || "unknown" : "local"
}

