import { HOTEL_POLICY } from "../config/hotel-policy.js"
import { isolatedInventory, physicalRoomScope } from "../config/inventory.js"
import { Booking, CategoryBookingRequest, HotelSettings, Notification, Payment, Room, ROOM_TYPES, PAYMENT_METHODS } from "../models/index.js"
import { calendarDate, check, fields, hash, hotelToday, integer, objectId, option, price, reference, stay, string } from "../lib/validation.js"

const holdMilliseconds = 15 * 60 * 1000
const draftMilliseconds = 2 * 60 * 1000
const expired = { $expr: { $lte: ["$holdExpiresAt", "$$NOW"] } }
const unexpired = { $expr: { $gt: ["$holdExpiresAt", "$$NOW"] } }
const holdStates = ["ALLOCATING", "PENDING_PAYMENT"]
const releasable = ["CANCELLED", "EXPIRED", "REQUIRES_REVIEW"]
export const inventoryScope = () => ({ archivedAt: null, ...(isolatedInventory() ? {} : physicalRoomScope) })
export const bookableRooms = () => ({ ...inventoryScope(), ...(isolatedInventory() ? {} : { isDemo: { $ne: true }, isProvisional: { $ne: true } }), isActive: true, operationalStatus: "ACTIVE" })
export const hasBookingConfirmation = status => ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"].includes(status)
export const bookingHistoryScope = () => ({
  $nor: [{ requestedRoomType: { $exists: true }, bookingStatus: "EXPIRED", allocationAcceptedAt: { $exists: false }, createdNotice: { $ne: true } }]
})
export const roomCard = fields => {
  const { _id, title, description, priceInPaise, roomType, capacity, amenities, images, isDemo, isProvisional } = fields
  return { _id, title, description, priceInPaise, roomType, capacity, amenities, images, isDemo, isProvisional }
}
export async function notify(type, id, title, message) {
  try {
    await Notification.updateOne({ type, relatedEntityId: id }, { $setOnInsert: { title, message } }, { upsert: true })
  } catch (error) {
    if (error.code !== 11000) throw error
  }
}
async function release(roomId, bookingId) {
  await Room.updateOne({ _id: roomId }, { $pull: { allocations: { bookingId } } })
}
export async function expireHolds(roomId) {
  const filter = { ...expired, ...(roomId ? { roomId } : {}) }
  await Promise.all([
    Booking.updateMany({ ...filter, bookingStatus: "ALLOCATING" }, { $set: { bookingStatus: "EXPIRED" } }),
    Booking.updateMany({ ...filter, bookingStatus: "PENDING_PAYMENT" }, { $set: { bookingStatus: "EXPIRED", paymentStatus: "FAILED" } })
  ])
}
export async function reconcileRoom(room) {
  const today = calendarDate(hotelToday())
  await expireHolds(room._id)
  await Room.updateOne({ _id: room._id }, { $pull: { allocations: { checkOutDate: { $lte: today } } } })
  if (!room.allocations?.length) return
  const ids = room.allocations.filter(item => item.checkOutDate > today).map(item => item.bookingId)
  if (!ids.length) return
  const terminal = await Booking.find({ _id: { $in: ids }, roomId: room._id, bookingStatus: { $in: releasable } }).select("_id").lean()
  if (terminal.length) {
    await Room.updateOne({ _id: room._id }, { $pull: { allocations: { bookingId: { $in: terminal.map(item => item._id) } } } })
  }
}

const overlappingAllocation = ({ checkInDate, checkOutDate }) => ({
  checkInDate: { $lt: checkOutDate }, checkOutDate: { $gt: checkInDate }
})
export async function availability(input) {
  fields(input, ["checkInDate", "checkOutDate", "numberOfGuests", "roomType"])
  const dates = stay(input)
  const filter = { ...bookableRooms(), capacity: { $gte: dates.numberOfGuests } }
  if (input.roomType) filter.roomType = option(input.roomType, ROOM_TYPES, "room category")
  const candidates = await Room.find(filter).select("_id allocations").lean()
  await Promise.all(candidates.map(reconcileRoom))
  const [rooms, settings] = await Promise.all([
    Room.find({ ...filter, _id: { $in: candidates.map(room => room._id) }, allocations: { $not: { $elemMatch: overlappingAllocation(dates) } } })
      .sort({ priceInPaise: 1, roomNumber: 1 }).lean(),
    HotelSettings.findOne({ singleton: "hotel" }).lean()
  ])
  return rooms.map(room => ({ ...roomCard(room), roomNumber: String(room.roomNumber), ...price(dates.numberOfNights, room.priceInPaise, settings?.taxBasisPoints), numberOfNights: dates.numberOfNights }))
}

export async function syncCounterPayment(booking) {
  if (booking.paymentMethod !== "PAY_AT_COUNTER" || !["CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED"].includes(booking.bookingStatus)) return
  const filter = { bookingId: booking._id, provider: "COUNTER" }
  const common = {
    guestId: booking.guestId, method: booking.paymentMethod, amountInPaise: booking.totalAmountInPaise, currency: booking.currency
  }
  try {
    await Payment.updateOne(filter, { $setOnInsert: { ...common, status: "PENDING" } }, { upsert: true })
  } catch (error) {
    if (error.code !== 11000) throw error
  }
  if (["PAID", "REFUND_PENDING", "REFUNDED"].includes(booking.paymentStatus)) {
    await Payment.updateOne(filter, { $set: { status: "RECEIVED", paidAt: booking.paidAt, recordedBy: booking.recordedBy } })
    if (booking.paymentStatus === "REFUND_PENDING") {
      await Payment.updateOne({ ...filter, refundStatus: "NONE" }, { $set: { refundStatus: "PENDING" } })
    }
    if (booking.paymentStatus === "REFUNDED") {
      await Payment.updateOne(filter, { $set: {
        refundStatus: "REFUNDED", refundedAmountInPaise: booking.totalAmountInPaise,
        refundedAt: booking.refundedAt, refundedBy: booking.refundedBy
      } })
    }
  } else if (booking.bookingStatus === "CANCELLED") {
    await Payment.updateOne({ ...filter, status: "PENDING" }, { $set: { status: "CANCELLED" } })
  }
}

export async function refreshBooking(booking) {
  if (!booking) return null
  if (holdStates.includes(booking.bookingStatus) && booking.holdExpiresAt <= new Date()) {
    await expireHolds(booking.roomId)
    booking = await Booking.findById(booking._id).lean()
  }
  if (releasable.includes(booking.bookingStatus)) await release(booking.roomId, booking._id)
  await syncCounterPayment(booking)
  if (["CONFIRMED", "PENDING_PAYMENT", "CHECKED_IN", "CHECKED_OUT"].includes(booking.bookingStatus) && !booking.createdNotice) {
    await notify("NEW_BOOKING", booking._id, "New room booking", booking.bookingReference)
    await Booking.updateOne({ _id: booking._id }, { $set: { createdNotice: true } })
  }
  if (booking.bookingStatus === "CANCELLED") {
    await notify("CANCELLATION", booking._id, "Booking cancelled", booking.bookingReference)
    if (booking.acceptedProviderPaymentId && booking.paymentStatus === "REFUND_PENDING") {
      await Payment.updateOne({ providerPaymentId: booking.acceptedProviderPaymentId, refundStatus: "NONE" }, { $set: { refundStatus: "PENDING" } })
    }
  }
  return booking
}

export async function allocateDraft(booking, afterAllocation, expectedTotal) {
  if (booking.bookingStatus !== "ALLOCATING") return refreshBooking(booking)
  const room = await Room.findById(booking.roomId).lean()
  if (room) await reconcileRoom(room)
  const current = await Booking.findOne({ _id: booking._id, bookingStatus: "ALLOCATING", ...unexpired }).lean()
  if (!current) return refreshBooking(await Booking.findById(booking._id).lean())
  const { _id: bookingId, roomId, checkInDate, checkOutDate, numberOfGuests } = current
  const result = await Room.updateOne({
    ...bookableRooms(), _id: roomId, capacity: { $gte: numberOfGuests },
    ...((current.requestedRoomType || current.roomPriceSnapshot.roomType) ? { roomType: current.requestedRoomType || current.roomPriceSnapshot.roomType } : {}),
    ...(expectedTotal === undefined ? {} : { priceInPaise: current.roomPriceSnapshot.priceInPaise, ...(isolatedInventory() ? { roomNumber: current.roomPriceSnapshot.roomNumber } : {
      $expr: { $and: [physicalRoomScope.$expr, { $eq: [{ $toString: "$roomNumber" }, current.roomPriceSnapshot.roomNumber] }] }
    }) }),
    allocations: { $not: { $elemMatch: overlappingAllocation(current) } }
  }, { $push: { allocations: { bookingId, checkInDate, checkOutDate, numberOfGuests } } })
  const owner = result.modifiedCount === 1 || await Room.exists({ _id: roomId, "allocations.bookingId": bookingId })
  const online = current.paymentMethod === "RAZORPAY"
  if (owner) {
    if (afterAllocation) await afterAllocation()
    await Booking.updateOne({ _id: bookingId, bookingStatus: "ALLOCATING", ...unexpired }, {
      $set: { bookingStatus: online ? "PENDING_PAYMENT" : "CONFIRMED", paymentStatus: online ? "PENDING" : "UNPAID",
        allocationAcceptedAt: new Date(), ...(online ? { holdExpiresAt: new Date(Date.now() + holdMilliseconds) } : {}) },
      ...(online ? {} : { $unset: { holdExpiresAt: 1 } })
    })
  } else {
    await Booking.updateOne({ _id: bookingId, bookingStatus: "ALLOCATING" }, { $set: { bookingStatus: "EXPIRED" } })
  }
  return refreshBooking(await Booking.findById(bookingId).lean())
}

export async function createBooking(account, input, afterAllocation, category) {
  fields(input, ["roomId", "checkInDate", "checkOutDate", "numberOfGuests", "paymentMethod", "idempotencyKey", "roomType", "roomNumber", "expectedTotalAmountInPaise"])
  const requestedType = input.roomType === undefined ? undefined : option(input.roomType, ROOM_TYPES, "room category")
  const selectedNumber = input.roomNumber === undefined ? undefined : string(input.roomNumber, "room number", 1, 32)
  const expectedTotal = input.expectedTotalAmountInPaise === undefined ? undefined :
    integer(input.expectedTotalAmountInPaise, "displayed total", 1, Number.MAX_SAFE_INTEGER)
  check(requestedType === undefined || expectedTotal !== undefined, "Review the displayed total before booking.")
  const roomId = objectId(input.roomId)
  const paymentMethod = option(input.paymentMethod, PAYMENT_METHODS, "payment method")
  const idempotencyKey = string(input.idempotencyKey, "idempotency key", 16, 80)
  const numberOfGuests = Number(input.numberOfGuests)
  const fingerprintParts = [roomId, input.checkInDate, input.checkOutDate, numberOfGuests, paymentMethod]
  if (category) fingerprintParts.push(category.roomType, category.maxTotal)
  if (requestedType !== undefined || expectedTotal !== undefined) fingerprintParts.push(requestedType, expectedTotal)
  if (selectedNumber !== undefined) fingerprintParts.push(selectedNumber)
  const requestFingerprint = hash(JSON.stringify(fingerprintParts))
  const key = { guestId: account._id, idempotencyKey }
  let booking = await Booking.findOne(key).lean()
  if (!booking) {
    const dates = stay(input)
    // Category candidates must reach a terminal draft before another room can be tried.
    const room = await Room.findOne({ ...(category ? {} : bookableRooms()), _id: roomId }).lean()
    check(room, "This room is unavailable. Select another available room.", 409, "ROOM_UNAVAILABLE")
    check(!requestedType || room.roomType === requestedType, "This room is outside the selected category. Select another available room.", 409, "ROOM_UNAVAILABLE")
    check(!selectedNumber || String(room.roomNumber) === selectedNumber, "The room number changed. Select an available room again.", 409, "ROOM_UNAVAILABLE")
    if (!category) check(room.capacity >= dates.numberOfGuests, "The room cannot accommodate that guest count.")
    const settings = await HotelSettings.findOne({ singleton: "hotel" }).lean()
    const { taxInPaise, totalAmountInPaise } = price(dates.numberOfNights, room.priceInPaise, settings?.taxBasisPoints)
    check(!category || totalAmountInPaise <= category.maxTotal, "The displayed rate changed. Review the current total and try again.", 409, "PRICE_CHANGED")
    check(expectedTotal === undefined || totalAmountInPaise === expectedTotal,
      "The displayed rate changed. Review the current total and try again.", 409, "PRICE_CHANGED")
    const { title, roomNumber, priceInPaise, isProvisional } = room
    try {
      const created = await Booking.create({
        ...key, ...dates, roomId, bookingReference: reference("CH"), guestName: account.fullName, guestMobile: account.phone,
        roomPriceSnapshot: { title, roomNumber, roomType: room.roomType, priceInPaise, isProvisional }, taxInPaise, totalAmountInPaise, paymentMethod,
        stayPolicy: { checkInTime: HOTEL_POLICY.checkInTime, checkOutTime: HOTEL_POLICY.checkOutTime,
          timeZone: HOTEL_POLICY.timeZone, utcOffset: HOTEL_POLICY.utcOffset },
        requestFingerprint, holdExpiresAt: new Date(Date.now() + draftMilliseconds),
        ...((category || requestedType) ? { requestedRoomType: category?.roomType || requestedType } : {})
      })
      booking = created.toObject()
    } catch (error) {
      if (error.code !== 11000) throw error
      booking = await Booking.findOne(key).lean()
      if (!booking) throw error
    }
  }
  check(booking.requestFingerprint === requestFingerprint, "This booking key was used for another selection.", 409)
  booking = await allocateDraft(booking, afterAllocation, expectedTotal)
  check(booking.bookingStatus !== "EXPIRED", "This room is no longer available at the selected rate. Review availability and select a room again.", 409,
    booking.allocationAcceptedAt || booking.createdNotice ? "HOLD_EXPIRED" : "ROOM_ALLOCATION_LOST")
  return booking
}

export async function createCategoryBooking(account, input) {
  fields(input, ["roomType", "checkInDate", "checkOutDate", "numberOfGuests", "paymentMethod", "idempotencyKey", "maxTotalAmountInPaise"])
  const roomType = option(input.roomType, ROOM_TYPES, "room category")
  const paymentMethod = option(input.paymentMethod, PAYMENT_METHODS, "payment method")
  const idempotencyKey = string(input.idempotencyKey, "idempotency key", 16, 80)
  const maxTotal = integer(input.maxTotalAmountInPaise, "maximum total", 1, Number.MAX_SAFE_INTEGER)
  const { checkInDate, checkOutDate, numberOfGuests } = input
  const dates = stay({ checkInDate, checkOutDate, numberOfGuests })
  const filter = { guestId: account._id, idempotencyKey }
  const requestFingerprint = hash(JSON.stringify([roomType, checkInDate, checkOutDate, dates.numberOfGuests, paymentMethod, maxTotal]))
  let request = await CategoryBookingRequest.findOne(filter).lean()
  if (!request) {
    const matches = await availability({ roomType, checkInDate, checkOutDate, numberOfGuests: dates.numberOfGuests })
    const candidateRoomIds = matches.filter(room => room.totalAmountInPaise <= maxTotal).map(room => room._id)
    try {
      request = await CategoryBookingRequest.create({ ...filter, requestFingerprint, candidateRoomIds })
    } catch (error) {
      if (error.code !== 11000) throw error
      request = await CategoryBookingRequest.findOne(filter).lean()
    }
  }
  check(request?.requestFingerprint === requestFingerprint, "This booking key was used for another selection.", 409)
  for (const candidate of request.candidateRoomIds) {
    const roomId = String(candidate)
    const attemptKey = hash(String(request._id) + ":" + roomId)
    try {
      return await createBooking(account, { roomId, checkInDate, checkOutDate, numberOfGuests, paymentMethod, idempotencyKey: attemptKey },
        undefined, { roomType, maxTotal })
    } catch (error) {
      if (error.code !== "ROOM_ALLOCATION_LOST") throw error
    }
  }
  check(false, "No rooms in this category are available for those dates at the displayed rate.", 409, "CATEGORY_UNAVAILABLE")
}

export async function findBooking(id, guestId) {
  const record = await Booking.findOne({ _id: objectId(id), ...(guestId ? { guestId } : {}) }).lean()
  check(record, "Booking not found.", 404)
  return refreshBooking(record)
}

export function publicBooking(booking) {
  const { _id, bookingReference, guestName, roomId, requestedRoomType, stayPolicy, checkInDate, checkOutDate, numberOfGuests, numberOfNights,
    roomPriceSnapshot, taxInPaise, totalAmountInPaise, currency, bookingStatus, paymentStatus, paymentMethod,
    holdExpiresAt, cancellationReason, paidAt, createdAt, updatedAt } = booking
  return { _id, bookingReference, guestName, roomId, requestedRoomType, stayPolicy, checkInDate, checkOutDate, numberOfGuests, numberOfNights,
    roomPriceSnapshot, taxInPaise, totalAmountInPaise, currency, bookingStatus, paymentStatus, paymentMethod,
    holdExpiresAt, cancellationReason, paidAt, createdAt, updatedAt }
}

export const transitions = { CONFIRMED: ["CHECKED_IN", "CANCELLED"], PENDING_PAYMENT: ["CANCELLED"], CHECKED_IN: ["CHECKED_OUT"] }
export async function transitionBooking(booking, action, reason, guest = false) {
  const status = booking.bookingStatus
  if (status === "CANCELLED" && action === "CANCELLED") return refreshBooking(booking)
  check(transitions[status]?.includes(action), "This booking cannot make that transition.", 409)
  const today = calendarDate(hotelToday())
  const change = { bookingStatus: action }
  if (action === "CANCELLED") {
    const settings = await HotelSettings.findOne({ singleton: "hotel" }).lean()
    if (guest) {
      check(settings?.allowGuestCancellation, "Online cancellation is unavailable. Contact the hotel.", 409)
      const localCheckIn = new Date(booking.checkInDate.toISOString().slice(0, 10) + "T" + (booking.stayPolicy?.checkInTime || HOTEL_POLICY.checkInTime) + ":00" + (booking.stayPolicy?.utcOffset || HOTEL_POLICY.utcOffset))
      check(+localCheckIn - Date.now() >= (settings.cancellationLeadHours ?? 0) * 3600000, "The cancellation deadline has passed.", 409)
    }
    check(booking.checkInDate >= today, "The stay has already started.", 409)
    change.cancellationReason = string(reason, "cancellation reason", 2, 500)
    if (booking.paymentStatus === "PAID") change.paymentStatus = "REFUND_PENDING"
  }
  if (action === "CHECKED_IN") check(booking.checkInDate <= today && today < booking.checkOutDate, "Check-in is only available during the stay.", 409)
  if (action === "CHECKED_OUT") check(booking.paymentStatus === "PAID", "Record the outstanding payment before checkout.", 409)
  const updated = await Booking.findOneAndUpdate({
    _id: booking._id, bookingStatus: status, paymentStatus: booking.paymentStatus
  }, { $set: change, $unset: { holdExpiresAt: 1 } }, { returnDocument: "after" }).lean()
  check(updated, "The booking changed. Refresh and try again.", 409)
  return refreshBooking(updated)
}

export function issuedReceipt(booking, date) {
  if (!booking.stayPolicy?.checkInTime || booking.receiptNumber) return {}
  return { receiptNumber: "RC-" + booking.bookingReference, receiptIssuedAt: date }
}

export async function recordCounterPayment(booking, adminId) {
  check(booking.paymentMethod === "PAY_AT_COUNTER", "Only counter payments can be recorded manually.", 409)
  const paidAt = new Date()
  const updated = await Booking.findOneAndUpdate({
    _id: booking._id, paymentMethod: "PAY_AT_COUNTER", bookingStatus: { $in: ["CONFIRMED", "CHECKED_IN"] }, paymentStatus: "UNPAID"
  }, { $set: { paymentStatus: "PAID", paidAt, recordedBy: adminId, ...issuedReceipt(booking, paidAt) } }, { returnDocument: "after" }).lean()
  if (updated) return refreshBooking(updated)
  const fresh = await Booking.findById(booking._id).lean()
  if (fresh?.paymentStatus === "PAID") {
    await syncCounterPayment(fresh)
    check(false, "This counter payment has already been recorded.", 409)
  }
  check(false, "This booking cannot accept a counter payment.", 409)
}

export async function recordCounterRefund(booking, adminId) {
  check(booking.paymentMethod === "PAY_AT_COUNTER", "Only counter refunds can be recorded manually.", 409)
  const updated = await Booking.findOneAndUpdate({
    _id: booking._id, paymentMethod: "PAY_AT_COUNTER", bookingStatus: "CANCELLED", paymentStatus: "REFUND_PENDING"
  }, { $set: { paymentStatus: "REFUNDED", refundedAt: new Date(), refundedBy: adminId } }, { returnDocument: "after" }).lean()
  if (updated) return refreshBooking(updated)
  const current = await Booking.findById(booking._id).lean()
  check(current?.paymentStatus === "REFUNDED", "This booking cannot record a counter refund.", 409)
  return refreshBooking(current)
}

