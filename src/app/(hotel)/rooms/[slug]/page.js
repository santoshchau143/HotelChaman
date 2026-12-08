import { StayTimings } from "@/components/stay-timings"
import Link from "next/link"
import { notFound } from "next/navigation"
import { currency } from "@/config/hotel"
import { PageIntro, Photo } from "@/components/site"
import { roomCategories } from "@/lib/public-content"
export default async function Category({ params }) {
  const { slug } = await params
  const room = (await roomCategories()).find(category => category.slug === slug)
  if (!room) notFound()
  return <><PageIntro eyebrow="ACCOMMODATION" title={room.title} text={room.description} />
    <div className="shell section split">
      <Photo src={room.image} alt={room.title === "AC Room" ? "An air-conditioned guest room" : "Non-AC room photograph unavailable"} />
      <div><h2>{room.title}</h2><p className="rate">{room.priceInPaise ? <><strong>{currency(room.priceInPaise)}</strong> per night</> : "Check rates for your dates"}</p><p>{room.capacity ? "Up to " + room.capacity + " guests, depending on the room." : "Check availability for your guest count and travel dates."}</p>
      {room.type === "AC" && <p>Air conditioning</p>}
      <StayTimings /><Link className="button dark" href={"/booking?roomType=" + room.type}>Check Availability</Link></div>
    </div></>
}

