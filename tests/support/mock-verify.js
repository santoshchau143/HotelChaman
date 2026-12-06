import { randomBytes } from "node:crypto"

export const testCode = "731604"

export function mockVerify() {
  const pending = new Map()
  let sends = 0
  let checks = 0
  return {
    available: () => true,
    get sends() { return sends },
    get checks() { return checks },
    async start(phone) {
      sends++
      if (!pending.has(phone)) pending.set(phone, "VE" + randomBytes(16).toString("hex"))
      return pending.get(phone)
    },
    async verify(phone, sid, code) {
      checks++
      if (pending.get(phone) !== sid || code !== testCode) return false
      pending.delete(phone)
      return true
    }
  }
}
