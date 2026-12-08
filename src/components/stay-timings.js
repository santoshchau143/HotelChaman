import { ARRIVAL, DEPARTURE } from "@/config/hotel-policy"

export function StayTimings() {
  return <p className="stay-timings">
    <span>Check-in: <strong>{ARRIVAL} IST</strong></span>
    <span>Check-out: <strong>{DEPARTURE} IST</strong></span>
  </p>
}
