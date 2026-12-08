"use client"
import { HOTEL_POLICY } from "@/config/hotel-policy"
import { StayTimings } from "./stay-timings"
import { useRef } from "react"
import { ArrowRight, CalendarDays, Search, UsersRound } from "lucide-react"

export function localToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: HOTEL_POLICY.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
}
export function tomorrow(value) {
  const date = new Date(value + "T00:00:00Z")
  if (!Number.isFinite(+date)) return tomorrow(localToday())
  date.setUTCDate(date.getUTCDate() + HOTEL_POLICY.minimumNights)
  return date.toISOString().slice(0, 10)
}
export function StayForm({ compact = false, selection = {} }) {
  const checkOutField = useRef(null)
  const checkIn = /^\d{4}-\d{2}-\d{2}$/.test(selection.checkInDate) ? selection.checkInDate : ""
  function changeDates(event) {
    const next = event.currentTarget.value
    const checkOut = checkOutField.current
    if (!checkOut) return
    checkOut.min = tomorrow(next || localToday())
    if (next && checkOut.value <= next) checkOut.value = ""
  }
  return <form className={"stay-form " + (compact ? "compact" : "")} action="/booking" method="get">
    <label><span><CalendarDays size={16} /> Check-in</span><input aria-label="Check-in" name="checkInDate" type="date" min={localToday()} defaultValue={checkIn} onInput={changeDates} required /></label>
    <label><span><CalendarDays size={16} /> Check-out</span><input ref={checkOutField} aria-label="Check-out" name="checkOutDate" type="date" min={tomorrow(checkIn || localToday())} defaultValue={selection.checkOutDate || ""} required /></label>
    <label><span><UsersRound size={16} /> Guests</span><input aria-label="Guests" name="numberOfGuests" type="number" min="1" max="100" defaultValue={selection.numberOfGuests || 2} required /></label>
    <label><span>Room Category</span><select aria-label="Room Category" name="roomType" defaultValue={selection.roomType || ""}><option value="">All room types</option><option value="AC">AC Room</option><option value="NON_AC">Non-AC Room</option></select></label>
    <button className="button dark" type="submit">{compact ? <Search size={17} /> : <ArrowRight size={17} />} Search Availability</button>
    <StayTimings />
  </form>
}

