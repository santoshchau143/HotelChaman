import { assertTestUri, connectDB } from "../../src/lib/db.js"
import { createBooking } from "../../src/services/booking.js"

assertTestUri(process.env.MONGODB_URI)
const { guestId, input } = JSON.parse(process.argv[2])
await connectDB()
await createBooking({ _id: guestId, fullName: "Interrupted Guest" }, input, () => process.exit(23))
process.exitCode = 1

