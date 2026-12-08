const base = "https://hotel.invalid"

export function guestReturnPath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      /[\\\u0000-\u001f\u007f]/.test(value)) return "/"
  try {
    const url = new URL(value, base)
    if (url.origin !== base || !/^\/(?:profile\/?|checkout\/?|booking(?:\/[A-Fa-f0-9]{24}(?:\/receipt)?)?\/?|services\/(?:cart|[a-z0-9]+(?:-[a-z0-9]+)*)\/?)$/.test(url.pathname)) return "/"
    return url.pathname + url.search + url.hash
  } catch {
    return "/"
  }
}
