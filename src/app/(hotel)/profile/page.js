import { GuestDashboard } from "@/components/booking-client"
import { PageIntro } from "@/components/site"
export const metadata = { title: "Your stays and profile" }
export default async function Page() { 
return <><PageIntro title="Your stays and profile" text="Manage your hotel bookings and account." /><div className="shell section"><GuestDashboard /></div></>
}
