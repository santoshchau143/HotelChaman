import { isDeepStrictEqual } from "node:util"
import bcrypt from "bcryptjs"
import { connectDB, databaseSupportsTransactions } from "../lib/db.js"
import { allModels, Admin, Guest, Room, Service, HotelSettings } from "../models/index.js"
import { HOTEL_NAME, HOTEL_PHONE, ROOM_CATEGORIES, SERVICES } from "../config/hotel.js"
import { emailAddress, phoneNumber, passwordInput, string } from "../lib/validation.js"

export const guestValidator = {
  $jsonSchema: { bsonType: "object", required: ["phone"], properties: {
    phone: { bsonType: "string", pattern: "^\\+91[6-9][0-9]{9}$" }
  } }
}
export async function setupDatabase() {
  const { connection } = await connectDB()
  const db = connection.db
  try {
    await db.createCollection(Guest.collection.name, { validator: guestValidator, validationLevel: "strict", validationAction: "error" })
  } catch (error) {
    if (error.code !== 48) throw error
    const [definition] = await db.listCollections({ name: Guest.collection.name }).toArray()
    const options = definition?.options
    const existing = options?.validator
    const matches = isDeepStrictEqual(existing, guestValidator)
    if (existing && Object.keys(existing).length && !matches) {
      throw new Error("An unexpected guest collection validator requires review.")
    }
    if (await Guest.collection.findOne({ $nor: [guestValidator] })) throw new Error("Existing guest phone data requires review.")
    if (!matches || (options.validationLevel ?? "strict") !== "strict" || (options.validationAction ?? "error") !== "error") {
      await db.command({ collMod: Guest.collection.name, validator: guestValidator, validationLevel: "strict", validationAction: "error" })
    }
  }
  for (const schema of allModels) {
    if (schema !== Guest) {
      try { await schema.createCollection() } catch (error) { if (error.code !== 48) throw error }
    }
    await schema.createIndexes()
  }
  await HotelSettings.updateOne({ singleton: "hotel" }, { $setOnInsert: { hotelName: HOTEL_NAME, contactNumber: HOTEL_PHONE } }, { upsert: true })
  return { transactions: await databaseSupportsTransactions(), database: db.databaseName }
}
export async function setupAdmin(env = process.env) {
  const existing = await Admin.exists({})
  if (existing) return false
  const fullName = string(env.ADMIN_NAME, "admin name", 2)
  const email = emailAddress(env.ADMIN_EMAIL)
  const phone = phoneNumber(env.ADMIN_PHONE)
  const passwordHash = await bcrypt.hash(passwordInput(env.ADMIN_PASSWORD), 12)
  try {
    await Admin.create({ fullName, email, phone, passwordHash })
    return true
  } catch (error) {
    if (error.code === 11000 && await Admin.exists({})) return false
    throw error
  }
}
export async function seedServices() {
  for (const service of SERVICES) {
    await Service.updateOne({ slug: service.slug }, { $setOnInsert: service }, { upsert: true })
  }
}
export async function seedDemo() {
  const uri = process.env.MONGODB_URI || ""
  if (!/^mongodb:\/\/(?:localhost|127\.0\.0\.1):27017\/grand_hotel_chaman(?:_test(?:_[a-z0-9]+)?)?$/.test(uri) || process.env.NODE_ENV === "production" || process.env.NETLIFY === "true") {
    throw new Error("Demo inventory requires a development MongoDB database on localhost.")
  }
  for (const item of ROOM_CATEGORIES) {
    const roomNumber = "DEMO-" + item.type
    const { title, type: roomType, image, priceInPaise, description } = item
    await Room.updateOne({ roomNumber }, { $setOnInsert: {
      roomNumber, roomType, images: [image], title, description, priceInPaise, capacity: 2, isDemo: true
    } }, { upsert: true })
  }
}

export async function seedProvisionalRooms() {
  const uri = process.env.MONGODB_URI || ""
  if (!/^mongodb:\/\/(?:localhost|127\.0\.0\.1):27017\/grand_hotel_chaman(?:_test(?:_[a-z0-9]+)?)?$/.test(uri) ||
      process.env.NODE_ENV === "production" || process.env.NETLIFY === "true") {
    throw new Error("Provisional inventory requires the local development database.")
  }
  const sharedAmenities = ["Double bed", "Attached bathroom", "Free Wi-Fi", "Television", "Ceiling fan", "Room service", "Drinking water"]
  const rooms = ROOM_CATEGORIES.flatMap(category => {
    const ac = category.type === "AC"
    return Array.from({ length: 10 }, (_, index) => ({
      roomNumber: String((ac ? 101 : 201) + index), roomType: category.type, title: category.title,
      description: "Provisional development inventory for up to two adults.",
      priceInPaise: category.priceInPaise, capacity: 2, isProvisional: true,
      amenities: ac ? ["Air conditioning", ...sharedAmenities] : sharedAmenities,
      images: [ac ? category.image : "/images/gallery/bed.jpeg"]
    }))
  })
  const roomNumbers = rooms.map(room => room.roomNumber)
  if (await Room.exists({ roomNumber: { $in: roomNumbers }, isProvisional: { $ne: true } })) {
    throw new Error("A proposed room number already belongs to another inventory record.")
  }
  let created = 0
  for (const room of rooms) {
    const result = await Room.updateOne({ roomNumber: room.roomNumber, isProvisional: true }, { $setOnInsert: room },
      { upsert: true, runValidators: true })
    created += result.upsertedCount
  }
  return { created, proposed: rooms.length }
}

