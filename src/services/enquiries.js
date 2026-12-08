import { Enquiry, Service } from "../models/index.js"
import { calendarDate, check, fields, hash, hotelToday, integer, phoneNumber, reference, string } from "../lib/validation.js"
import { limit } from "./auth.js"
import { notify } from "./booking.js"

export async function submitEnquiry(input, account, client) {
  fields(input, ["fullName", "phone", "service", "eventDate", "eventTime", "numberOfGuests", "message", "specialInstructions", "idempotencyKey"])
  await limit("enquiry-source", client, 45, 3600)
  const phone = phoneNumber(account?.phone ?? input.phone)
  await limit("enquiry-phone", phone, 6, 3600)
  const slug = string(input.service, "service", 1, 80)
  const service = await Service.findOne({ slug, isActive: true }).lean()
  check(service, "Service not found.", 404)
  const eventDate = input.eventDate === undefined || input.eventDate === "" ? undefined : calendarDate(input.eventDate)
  if (eventDate) check(eventDate >= calendarDate(hotelToday()), "Choose an event date today or later.")
  const eventTime = input.eventTime === "" ? undefined : input.eventTime
  check(eventTime === undefined || (typeof eventTime === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(eventTime)), "Choose a valid event time in IST.")
  const requestKey = string(input.idempotencyKey, "idempotency key", 16, 80)
  const values = {
    serviceId: service._id, fullName: string(account?.fullName ?? input.fullName, "full name", 2), phone, eventDate, eventTime,
    numberOfGuests: input.numberOfGuests === undefined || input.numberOfGuests === "" ? undefined :
      integer(input.numberOfGuests, "guest count", 1, 100000),
    message: string(input.message, "message", 5, 2500),
    specialInstructions: input.specialInstructions ? string(input.specialInstructions, "special instructions", 1, 1500) : undefined, guestId: account?._id
  }
  const requestFingerprint = hash(JSON.stringify(values))
  let enquiry = await Enquiry.findOne({ requestKey }).lean()
  if (!enquiry) {
    try {
      enquiry = (await Enquiry.create({ ...values, requestKey, requestFingerprint, enquiryReference: reference("ENQ") })).toObject()
    } catch (error) {
      if (error.code !== 11000) throw error
      enquiry = await Enquiry.findOne({ requestKey }).lean()
      if (!enquiry) throw error
    }
  }
  check(enquiry.requestFingerprint === requestFingerprint, "This enquiry key was already used.", 409)
  await notify("NEW_ENQUIRY", enquiry._id, "New service enquiry", enquiry.enquiryReference + " · " + service.name)
  return { enquiryReference: enquiry.enquiryReference }
}

