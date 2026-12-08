import { ARRIVAL, DEPARTURE } from "@/config/hotel-policy"

export function StayTimings() {
  return <p className="stay-timings">Check-in: {ARRIVAL} · Check-out: {DEPARTURE} · All timings are in IST.</p>
}
