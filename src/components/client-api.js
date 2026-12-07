export async function api(path, { method = "GET", data, signal } = {}) {
  const controller = method === "GET" ? new AbortController() : null
  const abortRead = () => controller.abort()
  const deadline = controller ? setTimeout(abortRead, 12000) : null
  if (controller && signal?.aborted) abortRead()
  if (controller) signal?.addEventListener("abort", abortRead, { once: true })
  let result
  let payload
  try {
    result = await fetch(path, {
      method, signal: controller?.signal || signal, cache: "no-store",
      ...(data === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
    })
    payload = await result.json()
  } catch (error) {
    if (signal?.aborted) throw error
    if (controller?.signal.aborted) throw new Error("The request took too long. Please try again.")
    if (!result || error instanceof TypeError) throw new TypeError("Unable to reach the hotel website. Check your connection and try again.", { cause: error })
    const responseError = new Error("The server returned an unexpected response. Please try again.")
    responseError.status = result.status
    throw responseError
  } finally {
    if (controller) {
      clearTimeout(deadline)
      signal?.removeEventListener("abort", abortRead)
    }
  }
  if (!result.ok) {
    const error = new Error(payload?.error || "Something went wrong. Please try again.")
    error.status = result.status
    error.code = payload?.code
    throw error
  }
  if (!payload || !Object.hasOwn(payload, "data")) throw new Error("The server returned an unexpected response. Please try again.")
  return payload.data
}
export const formValues = event => Object.fromEntries(new FormData(event.currentTarget))
export const statusText = value => {
  if (!value) return ""
  const special = { PAY_AT_COUNTER: "Pay at Counter", RAZORPAY: "Razorpay", NON_AC: "Non-AC", AC: "AC" }
  return special[value] || value.toLowerCase().replaceAll("_", " ").replace(/^./, text => text.toUpperCase())
}

