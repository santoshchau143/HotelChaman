export const HOTEL_POLICY = Object.freeze({
  checkInTime: "12:00", checkOutTime: "11:00", timeZone: "Asia/Kolkata", utcOffset: "+05:30", minimumNights: 1
})

export function clockLabel(time) {
  const [hours, minutes] = time.split(":")
  return (Number(hours) % 12 || 12) + ":" + minutes + (Number(hours) < 12 ? " AM" : " PM")
}

export const ARRIVAL = "From " + clockLabel(HOTEL_POLICY.checkInTime)
export const DEPARTURE = "By " + clockLabel(HOTEL_POLICY.checkOutTime)
export const TIMING_NOTICE = "Check-in is available from " + clockLabel(HOTEL_POLICY.checkInTime) +
  " on your arrival date. Check-out must be completed by " + clockLabel(HOTEL_POLICY.checkOutTime) +
  " on your departure date. Early check-in and late check-out are subject to hotel approval and room availability."

export const arrivalLabel = (date, time = HOTEL_POLICY.checkInTime) => date + " · From " + clockLabel(time) + " IST"
export const departureLabel = (date, time = HOTEL_POLICY.checkOutTime) => date + " · By " + clockLabel(time) + " IST"
export const bookingArrival = (date, policy) => policy?.checkInTime ? arrivalLabel(date, policy.checkInTime) : date
export const bookingDeparture = (date, policy) => policy?.checkOutTime ? departureLabel(date, policy.checkOutTime) : date
