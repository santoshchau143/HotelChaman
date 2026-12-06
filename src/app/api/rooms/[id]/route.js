import { endpoint, ok } from "@/lib/http"
import { check, objectId } from "@/lib/validation"
import { Room } from "@/models"
import { bookableRooms, roomCard } from "@/services/booking"

export const runtime = "nodejs"
export const GET = endpoint(async (_, { id }) => {
  const room = await Room.findOne({ ...bookableRooms(), _id: objectId(id) }).lean()
  check(room, "Room not found.", 404)
  return ok(roomCard(room))
})

