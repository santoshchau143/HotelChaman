import { GuestProfile } from "@/components/guest-profile"
import { PageIntro } from "@/components/site"

export const metadata = { title: "Your stays and profile" }
export default async function Page({ searchParams }) {
  const { next } = await searchParams
  return <><PageIntro title="Your stays and profile" text="Manage your hotel bookings and account." />
    <div className="shell section"><GuestProfile next={next} /></div>
  </>
}
