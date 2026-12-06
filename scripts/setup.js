import mongoose from "mongoose"
import { connectDB } from "../src/lib/db.js"
import { HOTEL_ADDRESS, HOTEL_PHONE } from "../src/config/hotel.js"
import { Booking, HotelSettings, Room } from "../src/models/index.js"
import { saveRoom } from "../src/services/admin.js"
import { setupAdmin, setupDatabase, seedDemo, seedProvisionalRooms, seedServices } from "../src/services/setup.js"
import { AppError } from "../src/lib/validation.js"

try {
  const action = process.argv[2]
  if (action === "local-inventory" &&
      (process.env.MONGODB_URI !== "mongodb://localhost:27017/grand_hotel_chaman" ||
       process.env.NODE_ENV === "production" || process.env.NETLIFY === "true")) {
    throw new AppError(400, "This command requires the designated local development database.")
  }
  await connectDB()
  if (action === "db") {
    const result = await setupDatabase()
    console.log(`Prepared ${result.database}. Transactions supported: ${result.transactions}.`)
  } else if (action === "admin") {
    await setupDatabase()
    console.log(await setupAdmin() ? "First admin created." : "Admin already initialized.")
  } else if (action === "services") {
    await seedServices()
    console.log("Service categories prepared.")
  } else if (action === "demo") {
    await seedDemo()
    console.log("Development room fixtures prepared.")
  } else if (action === "provisional") {
    await setupDatabase()
    const { created, proposed } = await seedProvisionalRooms()
    console.log(`Provisional inventory prepared: ${created} created, ${proposed - created} preserved.`)
  } else if (action === "local-inventory") {
    await setupDatabase()
    const demos = await Room.find({ isDemo: true, roomNumber: { $in: ["DEMO-AC", "DEMO-NON_AC"] } }).lean()
    const references = await Booking.countDocuments({ roomId: { $in: demos.map(room => room._id) } })
    console.log(`Legacy demo rooms: ${demos.length}. Booking references preserved: ${references}.`)
    const { created, proposed } = await seedProvisionalRooms()
    for (const room of demos.filter(item => item.isActive || item.operationalStatus !== "INACTIVE")) {
      await saveRoom({ isActive: false, operationalStatus: "INACTIVE" }, String(room._id))
    }
    for (const [field, value] of [["address", HOTEL_ADDRESS], ["contactNumber", HOTEL_PHONE]]) {
      await HotelSettings.updateOne({ singleton: "hotel", [field]: { $in: [null, ""] } }, { $set: { [field]: value } })
    }
    console.log(`Provisional inventory prepared: ${created} created, ${proposed - created} preserved. Legacy demo rooms are inactive.`)
  } else {
    throw new AppError(400, "Unknown setup command.")
  }
} catch (error) {
  console.error(error instanceof AppError ? error.message : "Setup failed. Check database connectivity, configuration and existing collection constraints.")
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}

