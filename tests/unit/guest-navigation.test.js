import assert from "node:assert/strict"
import { test } from "node:test"
import { guestReturnPath } from "../../src/lib/guest-navigation.js"

test("guest redirects default to home and preserve allowed booking continuations", () => {
  const booking = "/booking/0123456789abcdef01234567/receipt"
  for (const path of ["/profile#bookings", "/booking?roomType=AC", booking, "/checkout?roomType=NON_AC&numberOfGuests=2"]) {
    assert.equal(guestReturnPath(path), path)
  }
  for (const path of [undefined, [], "", "//evil.example", "https://evil.example", "/\\evil.example", "/admin/dashboard",
    "/booking/../admin", "/booking/%2e%2e/admin", "/booking/%2F%2Fevil.example", "/checkout\n",
    "/booking/not-an-id", "/CHECKOUT", "/profile/unrelated", "/checkout/anything"]) {
    assert.equal(guestReturnPath(path), "/")
  }
})
