import mongoose from "mongoose"
import { HOTEL_NAME } from "../config/hotel.js"

const { Schema, model, models } = mongoose
const phone = { type: String, required: true, match: /^\+91[6-9]\d{9}$/ }
const ref = (name, required = true) => ({ type: Schema.Types.ObjectId, ref: name, required })
const number = (min = 0, max = Number.MAX_SAFE_INTEGER) => ({ type: Number, required: true, min, max, validate: Number.isSafeInteger })
const choice = (values, defaultValue) => ({ type: String, enum: values, required: true, default: defaultValue })
const indexed = (name, fields, indexes = []) => {
  const schema = new Schema(fields, { timestamps: true, strict: "throw" })
  for (const [keys, options] of indexes) schema.index(keys, options)
  return models[name] || model(name, schema)
}
const named = (max = 100) => ({ type: String, required: true, trim: true, maxlength: max })
const secret = { type: String, required: true, select: false }
const active = { type: Boolean, default: true, required: true }
const unique = { unique: true }
const ttl = { expireAfterSeconds: 0 }
const accountFields = {
  fullName: named(), phone, passwordHash: secret, phoneVerifiedAt: Date, isActive: active,
  sessionVersion: { ...number(), default: 0 }
}
export const Guest = indexed("Guest", { ...accountFields, smsConsentAt: Date }, [[{ phone: 1 }, unique]])
export const Admin = indexed("Admin", {
  ...accountFields, email: { ...named(254), lowercase: true }, role: choice(["ADMIN"], "ADMIN"),
  emailVerifiedAt: Date, lastLoginAt: Date, bootstrapKey: { type: String, default: "first" }
}, [[{ phone: 1 }, unique], [{ email: 1 }, unique], [{ bootstrapKey: 1 }, unique]])

const allocation = new Schema({
  bookingId: ref("Booking"), checkInDate: Date, checkOutDate: Date, numberOfGuests: number(1, 100)
}, { _id: false })
export const ROOM_TYPES = ["AC", "NON_AC"]
export const ROOM_OPERATION = ["ACTIVE", "MAINTENANCE", "INACTIVE"]
const roomFields = {
  roomNumber: named(32), roomType: choice(ROOM_TYPES), title: named(), description: named(3000),
  priceInPaise: number(1, 100000000), capacity: number(1, 100),
  amenities: [String], images: [String], operationalStatus: choice(ROOM_OPERATION, "ACTIVE"),
  isActive: active, archivedAt: Date, isDemo: { type: Boolean, default: false }, isProvisional: { type: Boolean, default: false }
}
export const Room = indexed("Room", { ...roomFields, allocations: [allocation] }, [
  [{ roomNumber: 1 }, unique], [{ roomType: 1, isActive: 1, operationalStatus: 1, capacity: 1 }, {}]
])

export const BOOKING_STATES = ["ALLOCATING", "PENDING_PAYMENT", "CONFIRMED", "CANCELLED", "EXPIRED", "CHECKED_IN", "CHECKED_OUT", "REQUIRES_REVIEW"]
export const PAYMENT_STATES = ["UNPAID", "PENDING", "PAID", "FAILED", "REFUND_PENDING", "REFUNDED"]
export const PAYMENT_METHODS = ["PAY_AT_COUNTER", "RAZORPAY"]
const reference = () => named(40)
export const Booking = indexed("Booking", {
  bookingReference: reference(), guestId: ref("Guest"), roomId: ref("Room"),
  guestName: named(), guestMobile: { ...phone, required: false, select: false }, checkInDate: { type: Date, required: true }, checkOutDate: { type: Date, required: true },
  numberOfGuests: number(1, 100), numberOfNights: number(1, 30),
  roomPriceSnapshot: { title: named(), roomNumber: named(32), roomType: { type: String, enum: ROOM_TYPES }, priceInPaise: number(1), isProvisional: Boolean },
  taxInPaise: number(), totalAmountInPaise: number(1), currency: choice(["INR"], "INR"),
  bookingStatus: choice(BOOKING_STATES, "ALLOCATING"),
  paymentStatus: choice(PAYMENT_STATES, "UNPAID"), paymentMethod: choice(PAYMENT_METHODS),
  stayPolicy: { checkInTime: String, checkOutTime: String, timeZone: String, utcOffset: String },
  receiptNumber: String, receiptIssuedAt: Date,
  holdExpiresAt: Date, cancellationReason: String, idempotencyKey: named(80), requestFingerprint: named(150),
  requestedRoomType: { type: String, enum: ROOM_TYPES }, allocationAcceptedAt: Date,
  orderId: String, orderLeaseUntil: Date, orderLeaseToken: String, paidAt: Date, recordedBy: ref("Admin", false),
  refundedAt: Date, refundedBy: ref("Admin", false),
  acceptedProviderPaymentId: String, latestFailedProviderPaymentId: String, createdNotice: Boolean
}, [
  [{ bookingReference: 1 }, unique], [{ guestId: 1, idempotencyKey: 1 }, unique], [{ guestId: 1, createdAt: -1 }, {}],
  [{ roomId: 1, checkInDate: 1, checkOutDate: 1 }, {}], [{ bookingStatus: 1, holdExpiresAt: 1 }, {}],
  [{ orderId: 1 }, { unique: true, partialFilterExpression: { orderId: { $type: "string" } } }]
])

export const CategoryBookingRequest = indexed("CategoryBookingRequest", {
  guestId: ref("Guest"), idempotencyKey: named(80), requestFingerprint: named(150),
  candidateRoomIds: [ref("Room")]
}, [[{ guestId: 1, idempotencyKey: 1 }, unique]])

export const Payment = indexed("Payment", {
  bookingId: ref("Booking"), guestId: ref("Guest"), provider: choice(["COUNTER", "RAZORPAY"]),
  method: choice(PAYMENT_METHODS), amountInPaise: number(1), currency: { type: String, required: true, default: "INR", match: /^[A-Z]{3}$/ },
  providerOrderId: String, providerPaymentId: String, channel: { type: String, enum: ["upi", "netbanking"] }, status: choice(["PENDING", "FAILED", "RECEIVED", "REQUIRES_REVIEW", "CANCELLED"]),
  paidAt: Date, refundStatus: choice(["NONE", "PENDING", "PARTIAL", "REFUNDED"], "NONE"),
  refundedAmountInPaise: { ...number(), default: 0 }, recordedBy: ref("Admin", false), refundedAt: Date, refundedBy: ref("Admin", false)
}, [
  [{ providerPaymentId: 1 }, { unique: true, partialFilterExpression: { providerPaymentId: { $type: "string" } } }],
  [{ bookingId: 1, provider: 1 }, { unique: true, partialFilterExpression: { provider: "COUNTER" } }],
  [{ providerOrderId: 1 }, {}], [{ status: 1, paidAt: -1 }, {}], [{ bookingId: 1, createdAt: -1 }, {}]
])

export const Service = indexed("Service", {
  slug: named(80), name: named(), description: named(3000), images: [String], priceInPaise: { ...number(1), required: false }, isActive: active, displayOrder: number()
}, [[{ slug: 1 }, unique], [{ isActive: 1, displayOrder: 1 }, {}]])
export const ENQUIRY_STATES = ["NEW", "CONTACTED", "IN_PROGRESS", "RESOLVED", "CLOSED"]
export const Enquiry = indexed("Enquiry", {
  enquiryReference: reference(), guestId: ref("Guest", false), serviceId: ref("Service"),
  fullName: named(), phone, eventDate: Date, eventTime: String, specialInstructions: String, numberOfGuests: { ...number(1, 100000), required: false },
  message: named(2500), status: choice(ENQUIRY_STATES, "NEW"), adminNotes: String, requestKey: named(80), requestFingerprint: named(120)
}, [[{ enquiryReference: 1 }, unique], [{ requestKey: 1 }, unique], [{ serviceId: 1, status: 1, createdAt: -1 }, {}]])
export const OTPChallenge = indexed("OTPChallenge", {
  accountId: Schema.Types.ObjectId, accountType: choice(["guest", "admin"]), purpose: choice(["RECOVERY", "PHONE_VERIFY", "PHONE_CHANGE"]),
  channel: choice(["sms"]), challengeId: named(80), expiresAt: Date, codeExpiresAt: Date,
  phone: String, boundPhone: String, activePhone: String, decoyKey: String, providerSid: String, resendAt: Date,
  operationId: String, operationUntil: Date,
  attempts: { ...number(), default: 0 }, consumedAt: Date, resetDigest: { type: String, select: false },
  resetExpiresAt: Date, resetConsumedAt: Date, sessionVersion: Number
}, [[{ challengeId: 1 }, unique], [{ expiresAt: 1 }, ttl],
  [{ activePhone: 1 }, { unique: true, name: "one_verify_session_per_phone", partialFilterExpression: { activePhone: { $type: "string" } } }],
  [{ accountId: 1, accountType: 1, purpose: 1 }, {}], [{ decoyKey: 1, codeExpiresAt: 1 }, {}]
])
export const Notification = indexed("Notification", {
  type: named(), title: named(), message: named(3000), relatedEntityId: Schema.Types.ObjectId, readAt: Date
}, [[{ type: 1, relatedEntityId: 1 }, unique], [{ readAt: 1, createdAt: -1 }, {}]])
export const HotelSettings = indexed("HotelSettings", {
  singleton: { type: String, default: "hotel" }, hotelName: { ...named(), default: HOTEL_NAME },
  address: String, contactNumber: String, contactEmail: String, whatsappNumber: String, directionsUrl: String,
  checkInTime: String, checkOutTime: String, bookingPolicy: String, cancellationPolicy: String,
  privacyPolicy: String, allowGuestCancellation: { type: Boolean, default: false },
  cancellationLeadHours: { ...number(0, 8760), default: 0 }, taxBasisPoints: { ...number(0, 10000), default: 0 }
}, [[{ singleton: 1 }, unique]])

export const RateLimit = indexed("RateLimit", {
  key: named(150), count: number(), expiresAt: Date
}, [[{ key: 1 }, unique], [{ expiresAt: 1 }, ttl]])

export const RevokedSession = indexed("RevokedSession", {
  _id: String, expiresAt: { type: Date, required: true }
}, [[{ expiresAt: 1 }, ttl]])

export const allModels = [Guest, Admin, Room, Booking, CategoryBookingRequest, Payment, Service, Enquiry, OTPChallenge, Notification, HotelSettings, RateLimit, RevokedSession]

