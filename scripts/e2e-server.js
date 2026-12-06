import { spawn } from "node:child_process"
import mongoose from "mongoose"
import { isolatedTestEnvironment } from "../tests/support/isolated-db.js"
import { connectDB } from "../src/lib/db.js"
import { setupDatabase, setupAdmin, seedProvisionalRooms, seedServices } from "../src/services/setup.js"

Object.assign(process.env, isolatedTestEnvironment("browser", "http://127.0.0.1:3101"), { CHAMAN_E2E_DIST_DIR: ".next-e2e" })
await connectDB()
await setupDatabase()
await seedServices()
await seedProvisionalRooms()
await setupAdmin({
  ADMIN_NAME: "Browser Test Admin", ADMIN_EMAIL: "browser-admin@example.test", ADMIN_PHONE: "9801111111", ADMIN_PASSWORD: "BrowserAdmin123!"
})
await mongoose.disconnect()
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", "3101"], {
  env: { ...process.env, NODE_OPTIONS: [process.env.NODE_OPTIONS, "--import=./tests/support/mock-twilio-transport.js"].filter(Boolean).join(" "),
    TWILIO_ACCOUNT_SID: "AC" + "a".repeat(32), TWILIO_AUTH_TOKEN: "f".repeat(32), TWILIO_VERIFY_SERVICE_SID: "VA" + "b".repeat(32) },
  stdio: "inherit"
})
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal))
child.on("exit", code => { process.exitCode = code ?? 1 })

