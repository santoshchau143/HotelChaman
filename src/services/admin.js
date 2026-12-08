import { HOTEL_POLICY } from "../config/hotel-policy.js"
import { isolatedInventory, ROOM_NUMBERS } from "../config/inventory.js"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { Booking, Enquiry, Guest, HotelSettings, Notification, Payment, Room, Service, ROOM_TYPES, ROOM_OPERATION, BOOKING_STATES, PAYMENT_STATES, ENQUIRY_STATES } from "../models/index.js"
import { bool, calendarDate, check, emailAddress, fields, hotelToday, imagePath, integer, objectId, option, phoneNumber, safeRegex, string } from "../lib/validation.js"
import { bookableRooms, bookingHistoryScope, expireHolds, inventoryScope, publicBooking, reconcileRoom, refreshBooking, syncCounterPayment } from "./booking.js"

const roomEditable = ["roomNumber", "roomType", "title", "description", "priceInPaise", "capacity", "amenities", "images", "operationalStatus", "isActive"]
const validators = {
  roomNumber: value => string(value, "room number", 1, 32),
  roomType: value => option(value, ROOM_TYPES, "room category"),
  title: value => string(value, "room title"),
  description: value => string(value, "room description", 2, 3000),
  priceInPaise: value => integer(value, "price in paise", 1, 100000000),
  capacity: value => integer(value, "capacity", 1, 100),
  amenities: value => {
    check(Array.isArray(value) && value.length <= 30, "Enter up to 30 amenities.")
    return value.map(item => string(item, "amenity", 1, 70))
  },
  images: value => {
    check(Array.isArray(value) && value.length <= 12, "Enter up to 12 local images.")
    return value.map(item => {
      const path = imagePath(item)
      check(existsSync(join(process.cwd(), "public", path.slice(1))), "The selected hotel image is unavailable.")
      return path
    })
  },
  operationalStatus: value => option(value, ROOM_OPERATION, "operational status"),
  isActive: value => bool(value, "active status")
}
export async function saveRoom(input, id) {
  fields(input, roomEditable)
  const changes = Object.fromEntries(Object.entries(input).map(([key, value]) => [key, validators[key](value)]))
  if (changes.roomNumber !== undefined && !isolatedInventory()) {
    check(ROOM_NUMBERS.includes(changes.roomNumber), "Choose an approved room number from 101 to 116.")
    check(!await Room.exists({ roomNumber: { $in: [changes.roomNumber] }, ...(id ? { _id: { $ne: objectId(id) } } : {}) }), "This room number is already in use.", 409)
    check(!await Room.collection.findOne({ roomNumber: Number(changes.roomNumber), ...(id ? { _id: { $ne: Room.schema.path("_id").cast(id) } } : {}) }), "This room number is already in use.", 409)
  }
  if (!id) {
    check(roomEditable.slice(0, 6).every(key => Object.hasOwn(changes, key)), "Enter the required room details.")
    return Room.create(changes)
  }
  const room = await Room.findOne({ ...inventoryScope(), _id: objectId(id) }).lean()
  check(room, "Room not found.", 404)
  await reconcileRoom(room)
  const today = calendarDate(hotelToday())
  const gate = { ...inventoryScope(), _id: room._id }
  if (changes.isActive === false || (changes.operationalStatus && changes.operationalStatus !== "ACTIVE") || (changes.roomType && changes.roomType !== room.roomType)) {
    gate.allocations = { $not: { $elemMatch: { checkOutDate: { $gt: today } } } }
  } else if (changes.capacity !== undefined) {
    gate.allocations = { $not: { $elemMatch: { checkOutDate: { $gt: today }, numberOfGuests: { $gt: changes.capacity } } } }
  }
  const saved = await Room.findOneAndUpdate(gate, { $set: changes }, { returnDocument: "after", runValidators: true }).lean()
  check(saved, "This change conflicts with an active or upcoming booking.", 409)
  return saved
}

async function paginated(model, filter, params, projection = "", populate = null) {
  const page = params.page ? integer(params.page, "page", 1, 100000) : 1
  const limit = params.limit ? integer(params.limit, "page size", 1, 100) : 20
  const query = model.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).select(projection)
  if (populate) query.populate(populate)
  const [items, total] = await Promise.all([query.lean(), model.countDocuments(filter)])
  return { items, total, page, limit }
}
export async function adminBookingRecords(bookings) {
  if (!bookings.length) return []
  const snapshots = await Booking.find({ _id: { $in: bookings.map(booking => booking._id) } }, "_id guestMobile").lean()
  const saved = new Map(snapshots.map(booking => [String(booking._id), booking.guestMobile]))
  const missing = bookings.filter(booking => !saved.get(String(booking._id)))
  const guests = missing.length ? await Guest.find({ _id: { $in: missing.map(booking => booking.guestId) } }, "_id phone").lean() : []
  const registered = new Map(guests.map(guest => [String(guest._id), guest.phone]))
  return bookings.map(booking => {
    const mobile = saved.get(String(booking._id)) || registered.get(String(booking.guestId))
    return { ...publicBooking(booking), guestMobile: /^\+91[6-9]\d{9}$/.test(mobile) ? mobile : null }
  })
}

const search = params => params.search ? safeRegex(string(params.search, "search", 1, 100)) : null

export async function adminList(entity, params, { privateSearch = false } = {}) {
  const base = ["page", "limit", "search"]
  const filter = {}
  const pattern = search(params)
  if (entity === "rooms") {
    fields(params, [...base, "roomType", "status", "archived"])
    Object.assign(filter, params.archived === "true" ? { archivedAt: { $type: "date" } } : inventoryScope())
    if (params.roomType) filter.roomType = option(params.roomType, ROOM_TYPES, "room category")
    if (params.status) filter.operationalStatus = option(params.status, ROOM_OPERATION, "status")
    if (pattern) filter.$or = [{ roomNumber: pattern }, { title: pattern }]
    return paginated(Room, filter, params, "-allocations")
  }
  if (entity === "services") {
    fields(params, base)
    if (pattern) filter.$or = [{ name: pattern }, { slug: pattern }]
    return paginated(Service, filter, params)
  }
  if (entity === "guests") {
    fields(params, base)
    if (pattern) filter.$or = [{ fullName: pattern }, { phone: pattern }]
    return paginated(Guest, filter, params, "fullName phone phoneVerifiedAt isActive createdAt")
  }
  if (entity === "bookings") {
    fields(params, [...base, "status", "paymentStatus", "date", "guestId", "roomId", "roomType"])
    await expireHolds(params.roomId ? objectId(params.roomId) : undefined)
    if (pattern) {
      filter.$or = [{ bookingReference: pattern }, { guestName: pattern }, { "roomPriceSnapshot.roomNumber": pattern }]
      if (privateSearch && /^(?:(?:\+?91|0)[\s()-]*)?(?:[6-9][\s()-]*)(?:\d[\s()-]*){9}$/.test(params.search.trim())) {
        const mobile = phoneNumber(params.search)
        const guests = await Guest.distinct("_id", { phone: mobile })
        filter.$or.push({ guestMobile: mobile }, { guestMobile: null, guestId: { $in: guests } })
      }
    }
    if (params.status) filter.bookingStatus = option(params.status, BOOKING_STATES, "booking status")
    if (params.paymentStatus) filter.paymentStatus = option(params.paymentStatus, PAYMENT_STATES, "payment status")
    if (params.date) {
      const date = calendarDate(params.date)
      filter.checkInDate = { $lte: date }
      filter.checkOutDate = { $gt: date }
    }
    if (params.guestId) filter.guestId = objectId(params.guestId)
    if (params.roomId) filter.roomId = objectId(params.roomId)
    if (params.roomType) {
      const roomType = option(params.roomType, ROOM_TYPES, "room category")
      const matchingRooms = await Room.distinct("_id", { roomType })
      filter.$and = [{ $or: [
        { "roomPriceSnapshot.roomType": roomType },
        { "roomPriceSnapshot.roomType": { $exists: false }, requestedRoomType: roomType },
        { "roomPriceSnapshot.roomType": { $exists: false }, requestedRoomType: { $exists: false }, roomId: { $in: matchingRooms } }
      ] }]
    }
    Object.assign(filter, bookingHistoryScope())
    const result = await paginated(Booking, filter, params, "-idempotencyKey -requestFingerprint -orderLeaseToken")
    const records = await Promise.all(result.items.map(refreshBooking))
    return { ...result, items: await adminBookingRecords(records) }
  }
  if (entity === "payments") {
    fields(params, [...base, "status", "provider", "refundStatus"])
    if (params.status) filter.status = option(params.status, ["PENDING", "FAILED", "RECEIVED", "REQUIRES_REVIEW", "CANCELLED"], "payment status")
    if (params.provider) filter.provider = option(params.provider, ["RAZORPAY", "COUNTER"], "payment provider")
    if (params.refundStatus) filter.refundStatus = option(params.refundStatus, ["NONE", "PENDING", "PARTIAL", "REFUNDED"], "refund status")
    if (pattern) {
      const bookings = await Booking.find({ $or: [{ bookingReference: pattern }, { guestName: pattern }] }).select("_id").limit(200).lean()
      filter.$or = [{ providerPaymentId: pattern }, { providerOrderId: pattern }, { bookingId: { $in: bookings.map(item => item._id) } }]
    }
    // Repair interrupted counter-payment projections before rendering the list.
    const unsettled = await Booking.find({
      paymentMethod: "PAY_AT_COUNTER", bookingStatus: { $in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED"] }
    }).sort({ updatedAt: -1 }).limit(50).lean()
    await Promise.all(unsettled.map(syncCounterPayment))
    return paginated(Payment, filter, params, "", { path: "bookingId",
      select: "bookingReference guestName bookingStatus paymentStatus requestedRoomType roomPriceSnapshot.roomType roomPriceSnapshot.title roomPriceSnapshot.roomNumber" })
  }
  if (entity === "enquiries") {
    fields(params, [...base, "status", "serviceId", "id"])
    if (params.id) filter._id = objectId(params.id)
    if (pattern) filter.$or = [{ enquiryReference: pattern }, { fullName: pattern }, { phone: pattern }]
    if (params.serviceId) filter.serviceId = objectId(params.serviceId)
    if (params.status) filter.status = option(params.status, ENQUIRY_STATES, "enquiry status")
    return paginated(Enquiry, filter, params, "", { path: "serviceId", select: "name slug" })
  }
  if (entity === "notifications") {
    fields(params, ["page", "limit"])
    const [list, unread] = await Promise.all([
      paginated(Notification, {}, params),
      Notification.countDocuments({ readAt: null })
    ])
    const ids = list.items.filter(item => item.type === "NEW_ENQUIRY").map(item => item.relatedEntityId)
    const enquiries = await Enquiry.find({ _id: { $in: ids } }, "fullName phone eventDate serviceId")
      .populate("serviceId", "name").lean()
    const byId = new Map(enquiries.map(item => [String(item._id), item]))
    return { ...list, items: list.items.map(item => ({ ...item, enquiry: byId.get(String(item.relatedEntityId)) })), unread }
  }
  check(false, "Management section not found.", 404)
}

export async function guestStatus(id, input) {
  fields(input, ["isActive"])
  const desired = bool(input.isActive, "active status")
  const account = await Guest.findOneAndUpdate({ _id: objectId(id), isActive: { $ne: desired } }, {
    $set: { isActive: desired }, $inc: { sessionVersion: 1 }
  }, { returnDocument: "after" }).lean()
  const current = account ?? await Guest.findById(id).lean()
  check(current, "Guest not found.", 404)
  return { _id: current._id, isActive: current.isActive }
}

export async function updateEnquiry(id, input) {
  fields(input, ["status", "adminNotes"])
  const values = {
    ...(input.status !== undefined ? { status: option(input.status, ENQUIRY_STATES, "enquiry status") } : {}),
    ...(input.adminNotes !== undefined ? { adminNotes: string(input.adminNotes, "internal notes", 0, 5000) } : {})
  }
  const enquiry = await Enquiry.findByIdAndUpdate(objectId(id), { $set: values }, { returnDocument: "after" }).lean()
  check(enquiry, "Enquiry not found.", 404)
  return enquiry
}

export async function readNotification(id) {
  const found = await Notification.findById(objectId(id)).lean()
  check(found, "Notification not found.", 404)
  await Notification.updateOne({ _id: id, readAt: null }, { $set: { readAt: new Date() } })
  return { read: true }
}

export async function hotelSettings(publicOnly = false) {
  const record = await HotelSettings.findOne({ singleton: "hotel" }).select("-singleton -_id -__v").lean()
  if (!publicOnly || !record) return record
  const { hotelName, address, contactNumber, contactEmail, whatsappNumber, directionsUrl, bookingPolicy, cancellationPolicy, privacyPolicy, allowGuestCancellation, cancellationLeadHours, taxBasisPoints } = record
  return { hotelName, address, contactNumber, contactEmail, whatsappNumber, directionsUrl,
    checkInTime: HOTEL_POLICY.checkInTime, checkOutTime: HOTEL_POLICY.checkOutTime,
    bookingPolicy, cancellationPolicy, privacyPolicy, allowGuestCancellation, cancellationLeadHours, taxBasisPoints }
}

export async function saveSettings(input) {
  const values = {}
  const strings = { hotelName: 100, address: 350, bookingPolicy: 8000, cancellationPolicy: 8000, privacyPolicy: 8000 }
  const optional = { contactNumber: phoneNumber, whatsappNumber: phoneNumber, contactEmail: emailAddress }
  const times = ["checkInTime", "checkOutTime"]
  fields(input, [...Object.keys(strings), ...Object.keys(optional), ...times, "directionsUrl", "allowGuestCancellation", "cancellationLeadHours", "taxBasisPoints"])
  for (const [key, raw] of Object.entries(input)) {
    if (Object.hasOwn(strings, key)) values[key] = string(raw, key, key === "hotelName" ? 2 : 0, strings[key])
    else if (Object.hasOwn(optional, key)) values[key] = raw === "" ? "" : optional[key](raw)
    else if (times.includes(key)) {
      check(raw === "" || (typeof raw === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(raw)), "Enter a valid time.")
      values[key] = raw
    } else if (key === "directionsUrl") {
      check(raw === "" || (typeof raw === "string" && /^https:\/\/(?:www\.google\.[a-z.]+\/maps(?:[/?]|$)|maps\.app\.goo\.gl\/)/.test(raw) && raw.length <= 500), "Enter an HTTPS Google Maps directions link.")
      values[key] = raw
    } else if (key === "allowGuestCancellation") values[key] = bool(raw, "guest cancellation")
    else values[key] = integer(raw, key, 0, key === "taxBasisPoints" ? 10000 : 8760)
  }
  await HotelSettings.updateOne({ singleton: "hotel" }, { $set: values }, { upsert: true, runValidators: true })
  return hotelSettings()
}

export async function dashboard(input) {
  fields(input, ["date"])
  const date = input.date ? calendarDate(input.date) : calendarDate(hotelToday())
  const end = new Date(+date + 86400000)
  await expireHolds()
  const candidates = await Room.find(bookableRooms()).lean()
  await Promise.all(candidates.map(reconcileRoom))
  const confirmed = { bookingStatus: "CONFIRMED" }
  const [totalRooms, maintenanceRooms, availableRooms, totalBookings, confirmedBookings, checkIns, checkOuts, cancelledBookings, guests, counterDue, enquiries, revenue, recent] = await Promise.all([
    Room.countDocuments(inventoryScope()),
    Room.countDocuments({ ...inventoryScope(), operationalStatus: "MAINTENANCE" }),
    Room.countDocuments({ ...bookableRooms(), allocations: { $not: { $elemMatch: { checkInDate: { $lt: end }, checkOutDate: { $gt: date } } } } }),
    Booking.countDocuments({ ...bookingHistoryScope(), bookingStatus: { $ne: "ALLOCATING" } }),
    Booking.countDocuments(confirmed),
    Booking.countDocuments({ ...confirmed, checkInDate: { $gte: date } }),
    Booking.countDocuments({ bookingStatus: { $in: ["CONFIRMED", "CHECKED_IN"] }, checkOutDate: { $gte: date } }),
    Booking.countDocuments({ bookingStatus: "CANCELLED" }),
    Guest.countDocuments(),
    Booking.countDocuments({ paymentMethod: "PAY_AT_COUNTER", paymentStatus: "UNPAID", bookingStatus: { $in: ["CONFIRMED", "CHECKED_IN"] } }),
    Enquiry.countDocuments(),
    Promise.all([
      Booking.aggregate([{ $match: { paymentMethod: "PAY_AT_COUNTER", paymentStatus: { $in: ["PAID", "REFUND_PENDING"] } } }, { $group: { _id: null, total: { $sum: "$totalAmountInPaise" } } }]),
      Payment.aggregate([{ $match: { provider: "RAZORPAY", status: "RECEIVED", currency: "INR" } }, { $group: { _id: null, total: { $sum: { $subtract: ["$amountInPaise", "$refundedAmountInPaise"] } } } }])
    ]),
    Notification.find().sort({ createdAt: -1 }).limit(8).lean()
  ])
  const [acRooms, nonAcRooms, listedActiveRooms, archivedRooms, bookedRooms] = await Promise.all([
    Room.countDocuments({ ...inventoryScope(), roomType: "AC" }),
    Room.countDocuments({ ...inventoryScope(), roomType: "NON_AC" }),
    Room.countDocuments({ ...inventoryScope(), isActive: true }),
    Room.countDocuments({ archivedAt: { $type: "date" } }),
    Room.countDocuments({ ...inventoryScope(), allocations: { $elemMatch: { checkInDate: { $lt: end }, checkOutDate: { $gt: date } } } })
  ])
  const revenueInPaise = revenue.reduce((total, bucket) => total + (bucket[0]?.total ?? 0), 0)
  return { date, totalRooms, acRooms, nonAcRooms, inactiveRooms: totalRooms - listedActiveRooms, archivedRooms, bookedRooms, activeRooms: listedActiveRooms, maintenanceRooms, availableRooms, totalBookings, confirmedBookings, checkIns, checkOuts, cancelledBookings, guests, counterDue, enquiries, revenueInPaise, recent }
}

export async function adminServiceOptions() {
  return Service.find({ isActive: true }).sort({ displayOrder: 1 }).select("name slug").lean()
}


export async function saveService(input, id) {
  fields(input, ["slug", "name", "description", "images", "priceInPaise", "isActive", "displayOrder"])
  const changes = {}
  if (input.slug !== undefined) {
    const slug = string(input.slug, "service slug", 1, 80)
    check(!id && slug !== "cart" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), "Choose a unique service slug.")
    changes.slug = slug
  }
  if (input.name !== undefined) changes.name = string(input.name, "service name", 2, 100)
  if (input.description !== undefined) changes.description = string(input.description, "description", 2, 3000)
  if (input.images !== undefined) changes.images = validators.images(input.images)
  if (input.isActive !== undefined) changes.isActive = validators.isActive(input.isActive)
  if (input.displayOrder !== undefined) changes.displayOrder = integer(input.displayOrder, "display order", 0, 100000)
  if (input.priceInPaise !== undefined && input.priceInPaise !== null) changes.priceInPaise = validators.priceInPaise(input.priceInPaise)
  if (!id) {
    check(changes.slug && changes.name && changes.description, "Enter the service slug, name and description.")
    return Service.create({ isActive: false, displayOrder: 0, ...changes })
  }
  const saved = await Service.findByIdAndUpdate(objectId(id), { $set: changes,
    ...(input.priceInPaise === null ? { $unset: { priceInPaise: 1 } } : {}) }, { returnDocument: "after", runValidators: true }).lean()
  check(saved, "Service not found.", 404)
  return saved
}
