import { assertTestUri, connectDB } from "../../src/lib/db.js"
import { createBooking } from "../../src/services/booking.js"
import { Guest } from "../../src/models/index.js"

assertTestUri(process.env.MONGODB_URI)
const { guestId, input } = JSON.parse(process.argv[2])
await connectDB()
const guest = await Guest.findById(guestId).lean()
await createBooking(guest, input, () => process.exit(23))
process.exitCode = 1

