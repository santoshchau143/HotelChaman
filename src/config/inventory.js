export const ROOM_NUMBERS = Object.freeze(Array.from({ length: 16 }, (_, index) => String(index + 101)))
export const physicalRoomNumbers = [...ROOM_NUMBERS, ...ROOM_NUMBERS.map(Number)]
export const physicalRoomScope = { $expr: { $in: ["$roomNumber", physicalRoomNumbers] } }

export function isolatedInventory() {
  return process.env.NODE_ENV !== "production" && process.env.NETLIFY !== "true" &&
    /^mongodb:\/\/(?:localhost|127\.0\.0\.1):27017\/grand_hotel_chaman_test(?:_[a-z0-9]+)?$/.test(process.env.MONGODB_URI || "")
}
