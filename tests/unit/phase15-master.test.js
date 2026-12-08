import assert from "node:assert/strict"
import { test } from "node:test"
import { ROOM_NUMBERS, physicalRoomScope } from "../../src/config/inventory.js"
import { classifyRooms, inventoryTarget, roomAction } from "../../scripts/phase15-inventory.js"
import { ARRIVAL, DEPARTURE, HOTEL_POLICY } from "../../src/config/hotel-policy.js"
import { hotelToday, overlaps, price, stay } from "../../src/lib/validation.js"

test("inventory identifies physical numbers, duplicates, missing and malformed records numerically", () => {
  const valid = ROOM_NUMBERS.map((roomNumber, index) => ({ _id: "valid-" + index, roomNumber,
    roomType: index % 2 ? "AC" : "NON_AC", priceInPaise: 70000 + index, capacity: 2,
    amenities: ["Wi-Fi"], images: ["/images/rooms/ac.jpeg"], isActive: index % 2 === 0 }))
  const extra = [201, "120", 117, "100", "119", "121", "0101", "malformed"].map(roomNumber => ({ _id: roomNumber, roomNumber }))
  const results = classifyRooms([...extra, ...valid, { _id: "duplicate", roomNumber: 101 }])
  assert.deepEqual(results.valid.filter(room => room._id !== "duplicate"), valid)
  assert.deepEqual(results.duplicates, ["101"])
  assert.deepEqual(results.malformed, ["0101", "malformed"])
  assert.deepEqual(results.outside.map(room => room.roomNumber), ["100", 117, "119", "120", "121", 201, "0101", "malformed"])
  assert.deepEqual(classifyRooms(valid.slice(0, -1)).missing, ["116"])
})

test("inventory cleanup actions protect active, unresolved and uncertain dependencies", () => {
  const room = { roomNumber: "117" }
  const now = new Date("2030-01-01T10:00:00Z")
  const read = (bookings = [], payments = [], requests = 0, unknown = false) => roomAction(room, bookings, payments, requests, unknown, now)
  assert.equal(read(), "delete")
  assert.equal(read([{ bookingStatus: "CHECKED_OUT" }]), "archive")
  assert.equal(read([], [], 1), "archive")
  assert.equal(read([{ bookingStatus: "PENDING_PAYMENT", holdExpiresAt: new Date("2030-01-01T10:05:00Z") }]), "blocked")
  assert.equal(read([{ bookingStatus: "CHECKED_IN" }]), "blocked")
  assert.equal(read([], [{ status: "RECEIVED", refundStatus: "PENDING" }]), "blocked")
  assert.equal(read([], [], 0, true), "blocked")
  assert.equal(roomAction({ ...room, archivedAt: now }, [], [], 0, false, now), "archived")
  assert.throws(() => inventoryTarget("production", { ATLAS_MONGODB_URI: "mongodb://127.0.0.1:27017/grand_hotel_chaman" }))
  assert.match(inventoryTarget("local"), /^mongodb:\/\/127\.0\.0\.1:27017\/grand_hotel_chaman$/)
})

test("official IST timings pair with calendar nights across month, year and leap-day boundaries", () => {
  assert.deepEqual([ARRIVAL, DEPARTURE, HOTEL_POLICY.minimumNights], ["From 12:00 PM", "By 11:00 AM", 1])
  const arrival = new Date("2027-12-30T19:00:00Z")
  assert.equal(hotelToday(arrival), "2027-12-31")
  const make = (checkInDate, checkOutDate) => stay({ checkInDate, checkOutDate, numberOfGuests: 2 }, arrival)
  const first = make("2027-12-31", "2028-01-01")
  const next = make("2028-01-01", "2028-01-02")
  assert.equal(first.numberOfNights, 1)
  assert.equal(overlaps(first, next), false)
  assert.equal(overlaps(first, make("2027-12-31", "2028-01-02")), true)
  const leap = make("2028-02-28", "2028-03-01")
  assert.equal(leap.numberOfNights, 2)
  assert.equal(price(leap.numberOfNights, 71235).totalAmountInPaise, 142470)
  for (const dates of [["2028-02-31", "2028-03-01"], ["2028-02-29", "2028-02-29"], ["2027-12-30", "2027-12-31"]]) {
    assert.throws(() => make(...dates))
  }
})

test("production room scope recognizes canonical legacy numbers and excludes the retired range", () => {
  assert.deepEqual(ROOM_NUMBERS, Array.from({ length: 16 }, (_, index) => String(index + 101)))
  assert.deepEqual(physicalRoomScope.$expr.$in, ["$roomNumber", [...ROOM_NUMBERS, ...ROOM_NUMBERS.map(Number)]])
  assert.deepEqual(classifyRooms([204, 205, 206, 207].map(roomNumber => ({ roomNumber }))).outside.map(room => room.roomNumber), [204, 205, 206, 207])
})

test("an archived room is outside the working catalogue even if it has an approved number", () => {
  const rooms = ROOM_NUMBERS.map(roomNumber => ({ roomNumber }))
  rooms[10].archivedAt = new Date("2030-01-01")
  const result = classifyRooms(rooms)
  assert.deepEqual(result.missing, ["111"])
  assert.equal(result.valid.length, 15)
})

test("historical receipts, expired holds, and old allocations still require archival", () => {
  const now = new Date("2030-01-02T10:00:00Z")
  const room = { roomNumber: "204" }
  assert.equal(roomAction(room, [], [{ status: "RECEIVED" }], 0, false, now), "archive")
  assert.equal(roomAction(room, [{ bookingStatus: "ALLOCATING", holdExpiresAt: new Date("2030-01-02T09:59:00Z") }], [], 0, false, now), "archive")
  assert.equal(roomAction({ ...room, allocations: [{ checkOutDate: new Date("2030-01-01") }] }, [], [], 0, false, now), "archive")
})

test("Atlas inventory rejects mismatched database identity and disabled TLS verification", () => {
  const user = "test-account"
  const host = "example.mongodb.net"
  const env = { ATLAS_EXPECTED_HOST: host, ATLAS_EXPECTED_USERNAME: user }
  const valid = "mongodb+srv://test-account:fixture@example.mongodb.net/grand_hotel_chaman"
  assert.equal(inventoryTarget("production", { ...env, ATLAS_MONGODB_URI: valid }), valid)
  for (const uri of [valid + "?tls=false", valid + "?tlsAllowInvalidCertificates=true",
    valid.replace("grand_hotel_chaman", "another_database"), valid.replace(host, "other.mongodb.net")]) {
    assert.throws(() => inventoryTarget("production", { ...env, ATLAS_MONGODB_URI: uri }))
  }
})
