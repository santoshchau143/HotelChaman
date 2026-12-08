import mongoose from "mongoose"
import { connectDB } from "../src/lib/db.js"
import { setupAdmin, setupDatabase, seedServices } from "../src/services/setup.js"
import { AppError } from "../src/lib/validation.js"

try {
  const action = process.argv[2]
  if (["demo", "provisional", "local-inventory"].includes(action)) {
    throw new AppError(400, "Obsolete hotel inventory initializer. Use the read-only inventory audit and reviewed cleanup.")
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
  } else {
    throw new AppError(400, "Unknown setup command.")
  }
} catch (error) {
  console.error(error instanceof AppError ? error.message : "Setup failed. Check database connectivity, configuration and existing collection constraints.")
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}

