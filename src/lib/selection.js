export function selectionFrom(input, checkout = false) {
  const keys = ["checkInDate", "checkOutDate", "numberOfGuests", "roomType", ...(checkout ? ["roomId", "roomNumber"] : [])]
  return Object.fromEntries(keys.filter(key => typeof input[key] === "string" && input[key].length <= 60).map(key => [key, input[key]]))
}
