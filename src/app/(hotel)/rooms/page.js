import { PageIntro, RoomCards } from "@/components/site"
import { roomCategories } from "@/lib/public-content"
import { StayTimings } from "@/components/stay-timings"
export const metadata = { title: "Rooms" }
export default async function Rooms() {
  return <><PageIntro eyebrow="ACCOMMODATION" title="Explore our rooms" text="Check dates and guest count to see live rates and available rooms." /><section aria-label="Room categories" className="shell section"><StayTimings /><RoomCards categories={await roomCategories()} /></section></>
}

