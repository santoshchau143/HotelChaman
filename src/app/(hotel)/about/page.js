import Link from "next/link"
import { PageIntro, Photo } from "@/components/site"
export const metadata = { title: "About" }
export default function About() {
  return <><PageIntro eyebrow="ABOUT THE HOTEL" title="The Grand Hotel Chaman" text="Rooms, dining and events in Basti, Uttar Pradesh." />
    <div className="shell section split">
      <Photo src="/images/hotel/exterior.jpeg" alt="Outdoor event setup at The Grand Hotel Chaman" eager />
      <div><h2>Stay with us</h2><p>Choose an AC or Non-AC room and check availability for your dates.</p><p>The hotel welcomes enquiries for dining, birthdays, engagements, meetings, receptions and weddings.</p>
        <div className="actions"><Link href="/rooms" className="button dark">Explore Rooms</Link><Link href="/services" className="button outline">Explore Services</Link></div>
      </div>
    </div></>
}

