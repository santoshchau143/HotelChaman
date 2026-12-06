export async function api(path, { method = "GET", data, signal } = {}) {
  const result = await fetch(path, {
    method, signal, cache: "no-store",
    ...(data === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
  })
  let payload
  try { payload = await result.json() } catch { throw new Error("The server returned an unexpected response.") }
  if (!result.ok) {
    const error = new Error(payload.error || "Something went wrong. Please try again.")
    error.status = result.status
    error.code = payload.code
    throw error
  }
  return payload.data
}
export const formValues = event => Object.fromEntries(new FormData(event.currentTarget))
export const statusText = value => {
  if (!value) return ""
  const special = { PAY_AT_COUNTER: "Pay at Counter", RAZORPAY: "Razorpay", NON_AC: "Non-AC", AC: "AC" }
  return special[value] || value.toLowerCase().replaceAll("_", " ").replace(/^./, text => text.toUpperCase())
}

