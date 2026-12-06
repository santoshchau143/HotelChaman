import { endpoint, ok, query } from "@/lib/http"
import { fields, option } from "@/lib/validation"
import { Room, ROOM_TYPES } from "@/models"
import { bookableRooms, roomCard } from "@/services/booking"

export const runtime = "nodejs"
export const GET = endpoint(async request => {
  const input = fields(query(request), ["roomType"])
  const filter = bookableRooms()
  if (input.roomType) filter.roomType = option(input.roomType, ROOM_TYPES, "room category")
  const rooms = await Room.find(filter).sort({ priceInPaise: 1 }).limit(100).lean()
  return ok(rooms.map(roomCard))
})

