import { BookingDetails } from "@/components/booking-client"
import { PageIntro } from "@/components/site"
export const metadata = { title: "Booking details" }
export default async function Page({ params }) { const { id } = await params;
return <><PageIntro title="Booking details" text="Review the status and documents for your stay." /><div className="shell section"><BookingDetails id={id} /></div></>
}
