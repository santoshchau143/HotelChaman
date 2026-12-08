import { TIMING_NOTICE } from "@/config/hotel-policy"
import { StayTimings } from "@/components/stay-timings"
import { PageIntro } from "@/components/site"
import { publicSettings } from "@/lib/public-content"
export const metadata = { title: "Booking Policies" }
export default async function Policies() {
  const settings = await publicSettings()
  return <><PageIntro title="Booking policies" /><article className="shell section reading">
    <h2>Check-in and check-out</h2><StayTimings /><p>{TIMING_NOTICE}</p><p>Minimum stay is one night. Rooms are prepared between checkout and check-in. Rates are per calendar night.</p>
    <h2>Booking policy</h2><p className="preserve-lines">{settings.bookingPolicy || "Contact the hotel to confirm current booking terms and check-in details."}</p>
    <h2>Cancellation policy</h2><p className="preserve-lines">{settings.cancellationPolicy || "Contact the hotel to confirm the cancellation and refund terms that apply to your stay."}</p>
  </article></>
}

