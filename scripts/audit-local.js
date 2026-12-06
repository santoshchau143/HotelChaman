import { existsSync, readFileSync } from "node:fs"
import { isDeepStrictEqual, parseEnv } from "node:util"
import mongoose from "mongoose"
import { allModels, BOOKING_STATES, PAYMENT_STATES, ROOM_OPERATION, ROOM_TYPES } from "../src/models/index.js"
import { guestValidator } from "../src/services/setup.js"

const localUri = "mongodb://localhost:27017/grand_hotel_chaman"
const localUrl = "http://localhost:3000"
const readEnv = path => existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {}
const base = readEnv(".env")
const local = readEnv(".env.local")
const env = { ...base, ...local, ...process.env }
const template = parseEnv(readFileSync(".env.example", "utf8"))
const present = key => Boolean(env[key]?.trim())
const admin = ["ADMIN_NAME", "ADMIN_EMAIL", "ADMIN_PHONE", "ADMIN_PASSWORD"]
const groups = {
  admin, razorpay: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"],
  gmail: ["GMAIL_SMTP_USER", "GMAIL_SMTP_APP_PASSWORD"], twilio: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_MESSAGING_SERVICE_SID"]
}
console.log(JSON.stringify({
  environment: {
    mongoMatchesTarget: env.MONGODB_URI === localUri, appUrlMatchesTarget: env.APP_URL === localUrl,
    jwtMinimumLength: Buffer.byteLength(env.JWT_SECRET || "") >= 32, otpMinimumLength: Buffer.byteLength(env.OTP_SECRET || "") >= 32,
    separateSigningSecrets: present("JWT_SECRET") && present("OTP_SECRET") && env.JWT_SECRET !== env.OTP_SECRET,
    bootstrapTemplateBlank: admin.every(key => !template[key]),
    envFileExists: existsSync(".env"),
    adminConflicts: admin.filter(key => key in base && key in local && base[key] !== local[key]),
    ...Object.fromEntries(Object.entries(groups).map(([name, keys]) => [name, {
      present: keys.filter(present).length, required: keys.length
    }]))
  }
}, null, 2))

async function missingReference(db, source, key, target) {
  const [result] = await db.collection(source).aggregate([
    { $match: { [key]: { $ne: null } } },
    { $lookup: { from: target, localField: key, foreignField: "_id", as: "target" } },
    { $match: { "target.0": { $exists: false } } },
    { $count: "missing" }
  ]).toArray()
  return result?.missing ?? 0
}

try {
  if (env.MONGODB_URI !== localUri) throw new Error("Unexpected local URI")
  const { connection } = await mongoose.connect(localUri, { autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 5000 })
  const db = connection.db
  const topology = await db.admin().command({ hello: 1 })
  const collections = Object.fromEntries((await db.listCollections().toArray()).map(item => [item.name, item.options]))
  const schema = {}
  for (const model of allModels) {
    const name = model.collection.name
    if (!collections[name]) {
      schema[name] = { exists: false }
      continue
    }
    const indexes = await db.collection(name).indexes()
    const declared = model.schema.indexes()
    const missing = declared.filter(([key, options]) => !indexes.some(index =>
      isDeepStrictEqual(Object.entries(index.key), Object.entries(key)) &&
      Boolean(index.unique) === Boolean(options.unique) &&
      isDeepStrictEqual(index.partialFilterExpression, options.partialFilterExpression) &&
      index.expireAfterSeconds === options.expireAfterSeconds
    ))
    schema[name] = { exists: true, declared: declared.length, missing: missing.map(([key]) => key) }
  }
  const demo = await db.collection("rooms").find({ isDemo: true }, {
    projection: { roomNumber: 1, priceInPaise: 1, isActive: 1, operationalStatus: 1, allocations: 1 }
  }).toArray()
  const counts = {}
  for (const name of ["admins", "guests", "rooms", "bookings", "payments", "services", "enquiries"]) {
    counts[name] = await db.collection(name).countDocuments()
  }
  const demoInventory = []
  for (const room of demo) {
    const bookings = await db.collection("bookings").find({ roomId: room._id }, { projection: { _id: 1 } }).toArray()
    const payments = await db.collection("payments").countDocuments({ bookingId: { $in: bookings.map(item => item._id) } })
    demoInventory.push({ fixture: room.roomNumber, priceInPaise: room.priceInPaise, active: room.isActive,
      operationalStatus: room.operationalStatus, allocations: room.allocations?.length ?? 0, bookings: bookings.length, payments })
  }
  const relationships = [
    ["bookings", "roomId", "rooms"], ["bookings", "guestId", "guests"],
    ["payments", "bookingId", "bookings"], ["payments", "guestId", "guests"],
    ["enquiries", "serviceId", "services"], ["enquiries", "guestId", "guests"]
  ]
  const missingReferences = Object.fromEntries(await Promise.all(relationships.map(async ([from, key, to]) =>
    [from + "." + key, await missingReference(db, from, key, to)]
  )))
  const details = await db.collection("hotelsettings").findOne({ singleton: "hotel" })
  const configuredSettings = Object.fromEntries(["address", "contactNumber", "whatsappNumber", "contactEmail", "checkInTime", "checkOutTime", "bookingPolicy", "cancellationPolicy"]
    .map(key => [key, Boolean(details?.[key])]))
  const phonesValid = isDeepStrictEqual(collections.guests?.validator, guestValidator) &&
    collections.guests?.validationAction === "error" && collections.guests?.validationLevel === "strict"
  const roomRows = await db.collection("rooms").find({}, {
    projection: { roomNumber: 1, roomType: 1, priceInPaise: 1, capacity: 1, operationalStatus: 1, isProvisional: 1, allocations: 1 }
  }).toArray()
  const bookingRows = await db.collection("bookings").find({}, {
    projection: { roomId: 1, bookingStatus: 1, paymentStatus: 1, totalAmountInPaise: 1, holdExpiresAt: 1 }
  }).toArray()
  const bookingsById = new Map(bookingRows.map(row => [String(row._id), row]))
  let orphanAllocations = 0
  let overlappingAllocations = 0
  let expiredHoldAllocations = 0
  for (const room of roomRows) {
    const allocations = [...(room.allocations || [])].sort((a, b) => a.checkInDate - b.checkInDate)
    let previousCheckout = 0
    for (const allocation of allocations) {
      const owner = bookingsById.get(String(allocation.bookingId))
      if (!owner || String(owner.roomId) !== String(room._id)) orphanAllocations++
      if (+allocation.checkInDate < previousCheckout) overlappingAllocations++
      previousCheckout = Math.max(previousCheckout, +allocation.checkOutDate)
      if (owner && (owner.bookingStatus === "EXPIRED" || (["ALLOCATING", "PENDING_PAYMENT"].includes(owner.bookingStatus) &&
        owner.holdExpiresAt && +owner.holdExpiresAt <= Date.now()))) expiredHoldAllocations++
    }
  }
  const validPrice = value => Number.isSafeInteger(value) && value > 0
  const payments = await db.collection("payments").find({}, { projection: { amountInPaise: 1 } }).toArray()
  const integrity = {
    duplicateRoomNumbers: roomRows.length - new Set(roomRows.map(room => room.roomNumber)).size,
    invalidRoomValues: roomRows.filter(room => !ROOM_TYPES.includes(room.roomType) || !ROOM_OPERATION.includes(room.operationalStatus) ||
      !validPrice(room.priceInPaise) || !Number.isSafeInteger(room.capacity) || room.capacity < 1).length,
    invalidBookingValues: bookingRows.filter(booking => !BOOKING_STATES.includes(booking.bookingStatus) ||
      !PAYMENT_STATES.includes(booking.paymentStatus) || !validPrice(booking.totalAmountInPaise)).length,
    invalidPaymentAmounts: payments.filter(payment => !validPrice(payment.amountInPaise)).length,
    orphanAllocations, overlappingAllocations, expiredHoldAllocations
  }
  const provisional = ROOM_TYPES.map(roomType => {
    const rows = roomRows.filter(room => room.isProvisional && room.roomType === roomType)
    return { roomType, count: rows.length, ratesInPaise: [...new Set(rows.map(room => room.priceInPaise))],
      capacities: [...new Set(rows.map(room => room.capacity))] }
  })
  console.log(JSON.stringify({ database: db.databaseName, standalone: !topology.setName && topology.msg !== "isdbgrid",
    schema, strictGuestPhoneValidator: phonesValid, counts, demoInventory, missingReferences, integrity, provisional, configuredSettings }, null, 2))
  if (!phonesValid || Object.values(schema).some(item => !item.exists || item.missing.length) ||
    Object.values(missingReferences).some(Boolean) || Object.values(integrity).some(Boolean)) process.exitCode = 1
} catch {
  console.error("Local inventory audit could not complete. Check the expected database URI and MongoDB availability.")
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}

