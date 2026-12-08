import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import mongoose from "mongoose"
import { allModels } from "../src/models/index.js"
import { ROOM_NUMBERS } from "../src/config/inventory.js"
import { SERVICES } from "../src/config/hotel.js"
import { hotelToday } from "../src/lib/validation.js"

const { MongoClient, BSON } = mongoose.mongo
const database = "grand_hotel_chaman"
const expectedCollections = new Set(allModels.map(model => model.collection.name))
const digest = value => createHash("sha256").update(BSON.EJSON.stringify(value)).digest("hex")
const activeHold = ["ALLOCATING", "PENDING_PAYMENT"]
const normalize = value => typeof value === "number" && Number.isSafeInteger(value) ? String(value) :
  typeof value === "string" && /^(?:0|[1-9]\d{0,14})$/.test(value) ? value : null

export function classifyRooms(rooms) {
  const counts = new Map()
  for (const room of rooms) {
    const number = normalize(room.roomNumber)
    if (number !== null) counts.set(number, (counts.get(number) || 0) + 1)
  }
  const valid = rooms.filter(room => ROOM_NUMBERS.includes(normalize(room.roomNumber)) && !room.archivedAt)
  return {
    valid, missing: ROOM_NUMBERS.filter(number => !valid.some(room => normalize(room.roomNumber) === number)),
    duplicates: [...counts].filter(([, count]) => count > 1).map(([number]) => number).sort((a, b) => a - b),
    malformed: rooms.filter(room => normalize(room.roomNumber) === null && !room.isDemo).map(room => room._id),
    outside: rooms.filter(room => !ROOM_NUMBERS.includes(normalize(room.roomNumber)))
      .sort((a, b) => Number(normalize(a.roomNumber) ?? Infinity) - Number(normalize(b.roomNumber) ?? Infinity))
  }
}

export function roomAction(room, bookings, payments, categoryRequests, unknown, now = new Date()) {
  const today = new Date(hotelToday(now))
  const live = bookings.some(booking =>
    booking.bookingStatus === "CHECKED_IN" ||
    (booking.bookingStatus === "CONFIRMED" && (!booking.checkOutDate || booking.checkOutDate > today)) ||
    (activeHold.includes(booking.bookingStatus) && (!booking.holdExpiresAt || booking.holdExpiresAt > now)) ||
    booking.bookingStatus === "REQUIRES_REVIEW" || booking.paymentStatus === "REFUND_PENDING")
  const futureAllocation = (room.allocations || []).some(allocation => !allocation.checkOutDate || allocation.checkOutDate > today)
  if (unknown || live || futureAllocation || payments.some(payment =>
    ["REQUIRES_REVIEW", "PENDING"].includes(payment.status) || payment.refundStatus === "PENDING")) return "blocked"
  if (room.archivedAt) return "archived"
  if (normalize(room.roomNumber) === null && !room.isDemo) return "blocked"
  return bookings.length || payments.length || categoryRequests || room.allocations?.length ? "archive" : "delete"
}

async function dependencyReport(db, room, unknown, session) {
  const ids = [room._id, String(room._id)]
  const number = normalize(room.roomNumber)
  const numberFilter = number === null ? [room.roomNumber] : [number, Number(number)]
  const bookings = await db.collection("bookings").find({ $or: [
    { roomId: { $in: ids } }, { "roomPriceSnapshot.roomNumber": { $in: numberFilter } },
    { _id: { $in: (room.allocations || []).map(item => item.bookingId) } }
  ] }, { session, projection: { bookingStatus: 1, paymentStatus: 1, checkOutDate: 1, holdExpiresAt: 1 } }).toArray()
  const bookingIds = bookings.flatMap(booking => [booking._id, String(booking._id)])
  const payments = await db.collection("payments").find({ $or: [
    { bookingId: { $in: bookingIds } }, { roomId: { $in: ids } }
  ] }, { session, projection: { status: 1, refundStatus: 1 } }).toArray()
  const categoryRequests = await db.collection("categorybookingrequests").countDocuments({ candidateRoomIds: { $in: ids } }, { session })
  return { bookings: bookings.length, payments: payments.length, categoryRequests,
    allocations: room.allocations?.length || 0, action: roomAction(room, bookings, payments, categoryRequests, unknown) }
}

export async function inventoryAudit(db, session) {
  const [rooms, collections, services] = await Promise.all([
    db.collection("rooms").find({}, { session }).sort({ _id: 1 }).toArray(),
    db.listCollections({}, { nameOnly: true }).toArray(),
    db.collection("services").find({}, { session }).sort({ _id: 1 }).toArray()
  ])
  const unexpected = collections.map(({ name }) => name).filter(name => !name.startsWith("system.") && !expectedCollections.has(name))
  const { valid, outside, ...numbers } = classifyRooms(rooms)
  const summarize = room => {
    const { _id, roomNumber, roomType, priceInPaise, isActive, operationalStatus, archivedAt, isProvisional, isDemo } = room
    return { _id, roomNumber, roomType, priceInPaise, isActive, operationalStatus, archivedAt, isProvisional, isDemo }
  }
  const outsideReport = await Promise.all(outside.map(async room => ({
    ...summarize(room), ...(await dependencyReport(db, room, unexpected.length > 0, session)), fingerprint: digest(room)
  })))
  const servicePlan = await Promise.all(SERVICES.map(async ({ slug, name }) => {
    const matches = services.filter(service => service.slug === slug || service.name?.trim().toLowerCase() === name.toLowerCase())
    const service = matches.find(record => record.slug === slug)
    const count = service ? await db.collection("enquiries").countDocuments({ serviceId: { $in: [service._id, String(service._id)] } }, { session }) : 0
    const action = !service || matches.length !== 1 ? "blocked" : service.isActive ? "preserve" : "activate"
    return { slug, name, action, matches: matches.length, enquiries: count, service, fingerprint: service && digest(service) }
  }))
  return { rooms, inventory: {
    total: rooms.length, recognized: valid.length, verified: valid.filter(room => !room.isProvisional && !room.isDemo).length,
    ac: valid.filter(room => room.roomType === "AC").length, nonAc: valid.filter(room => room.roomType === "NON_AC").length,
    active: valid.filter(room => room.isActive).length, inactive: valid.filter(room => !room.isActive).length,
    archived: rooms.filter(room => room.archivedAt).length, retained: valid.map(summarize).sort((a, b) => a.roomNumber - b.roomNumber),
    ...numbers, unexpected, outside: outsideReport
  }, servicePlan }
}

export function inventoryTarget(scope, env = process.env) {
  if (scope === "local") return "mongodb://127.0.0.1:27017/" + database
  if (scope !== "production") throw new Error("Choose local or production.")
  const uri = env.ATLAS_MONGODB_URI
  const url = new URL(uri)
  if (url.protocol !== "mongodb+srv:" || url.pathname !== "/" + database ||
      url.hostname !== env.ATLAS_EXPECTED_HOST?.toLowerCase() || !url.hostname.endsWith(".mongodb.net") ||
      decodeURIComponent(url.username) !== env.ATLAS_EXPECTED_USERNAME || !url.password ||
      /(?:tlsinsecure|tlsallowinvalid|tls=false|ssl=false)/i.test(url.search)) throw new Error("Production target did not match the approved configuration.")
  return uri
}

async function applyLocal(db, audit, session) {
  const rooms = db.collection("rooms")
  const updated = []
  for (const decision of audit.inventory.outside.filter(item => ["delete", "archive"].includes(item.action))) {
    const original = audit.rooms.find(room => String(room._id) === String(decision._id))
    const current = await rooms.findOne({ _id: original._id }, { session })
    if (!current || digest(current) !== decision.fingerprint) throw new Error("Room changed since review.")
    const latest = await dependencyReport(db, current, false, session)
    if (latest.action !== decision.action) throw new Error("Room dependencies changed since review.")
    const guard = { _id: current._id, updatedAt: current.updatedAt ?? null, allocations: current.allocations ?? { $exists: false } }
    const archivedAt = new Date()
    const parked = await rooms.updateOne(guard, {
      $set: { archivedAt, isActive: false, operationalStatus: "INACTIVE", updatedAt: archivedAt }
    }, { session })
    if (parked.modifiedCount !== 1) throw new Error("Room changed during cleanup.")
    if (decision.action === "delete") {
      const directDependencies = await dependencyReport(db, current, false, session)
      if (directDependencies.action === "delete") {
        const deleted = await rooms.deleteOne({ _id: current._id, archivedAt }, { session })
        if (deleted.deletedCount !== 1) throw new Error("Room changed during cleanup.")
        updated.push({ roomNumber: current.roomNumber, action: "deleted" })
        continue
      }
    }
    updated.push({ roomNumber: current.roomNumber, action: "archived" })
  }
  return updated
}

async function main([scope, mode, reviewFile]) {
  if (!["--dry-run", "--apply-local", "--activate-reviewed-services"].includes(mode) ||
      (mode === "--apply-local" && scope !== "local") || (mode === "--activate-reviewed-services" && scope !== "production") ||
      (mode !== "--dry-run" && !reviewFile)) throw new Error("Choose a supported inventory operation and a reviewed plan for writes.")
  const uri = inventoryTarget(scope)
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 })
  try {
    const db = client.db(database)
    const audit = await inventoryAudit(db)
    const plan = { scope, target: new URL(uri).hostname, database, inventory: audit.inventory, services: audit.servicePlan }
    if (mode === "--dry-run") {
      console.log(JSON.stringify(plan, null, 2))
      return
    }
    const saved = JSON.parse((await readFile(reviewFile, "utf8")).replace(/^\uFEFF/, ""))
    const comparable = mode === "--apply-local" ? "inventory" : "services"
    if (saved.scope !== scope || saved.target !== plan.target || saved.database !== database ||
        JSON.stringify(saved[comparable]) !== JSON.stringify(JSON.parse(JSON.stringify(plan[comparable])))) throw new Error("The reviewed plan no longer matches database state.")
    if (mode === "--apply-local" && audit.inventory.unexpected.length) throw new Error("Unmapped collections need dependency review.")
    if (mode === "--activate-reviewed-services" && audit.servicePlan.some(item => item.action === "blocked")) throw new Error("The service catalogue contains an unresolved match.")
    const actionable = new Set(audit.inventory.outside.filter(item => ["archive", "delete"].includes(item.action)).map(item => String(item._id)))
    const originals = mode === "--apply-local" ? audit.rooms.filter(room => actionable.has(String(room._id))) :
      audit.servicePlan.filter(item => item.action === "activate").map(item => item.service)
    if (!originals.length) {
      console.log("No changes required.")
      return
    }
    await mkdir("backups/phase-15", { recursive: true })
    await writeFile("backups/phase-15/" + scope + "-" + Date.now() + ".bson.json", BSON.EJSON.stringify(originals, null, 2), { flag: "wx", mode: 0o600 })
    if (mode === "--apply-local") console.log(JSON.stringify(await applyLocal(db, audit)))
    else await client.withSession(session => session.withTransaction(async () => {
      for (const { service, action, fingerprint } of audit.servicePlan) {
        if (action !== "activate") continue
        const current = await db.collection("services").findOne({ _id: service._id }, { session })
        if (!current || digest(current) !== fingerprint) throw new Error("A reviewed service changed.")
        await db.collection("services").updateOne({ _id: service._id, isActive: service.isActive },
          { $set: { isActive: true, updatedAt: new Date() } }, { session })
      }
    }))
  } finally { await client.close() }
}

if (process.argv[1]?.endsWith("phase15-inventory.js")) {
  try { await main(process.argv.slice(2)) }
  catch (error) {
    console.error("Inventory operation stopped.", error.constructor.name, error.code ?? "", error.code ? "" : error.message?.split(/\r?\n/, 1)[0]?.replace(/mongodb[^ ]*/gi, "[redacted]"))
    process.exitCode = 1
  }
}
