import { ARRIVAL, DEPARTURE } from "@/config/hotel-policy"
import { AddService, RetryServices } from "./service-cart"
import { HotelImage } from "./hotel-image"
import { FooterReservations } from "./footer-reservations"
import Link from "next/link"
import { ArrowRight, BedDouble, CalendarDays, Clock3, Mail, MapPin, MessageCircle, Phone, Snowflake } from "lucide-react"
import { currency, GALLERY, ROOM_CATEGORIES, SITE_LINKS } from "@/config/hotel"
import { Brand } from "./site-nav"
import { StayForm } from "./stay-form"

export function Heading({ eyebrow, title, text, className = "" }) {
  return <div className={"section-heading " + className}>
    {eyebrow && <p className="eyebrow">{eyebrow}</p>}
    <h2>{title}</h2>
    {text && <p>{text}</p>}
  </div>
}
export function PageIntro({ eyebrow, title, text }) {
  return <div className="page-intro"><div className="shell">
    {eyebrow && <p className="eyebrow">{eyebrow}</p>}
    <h1>{title}</h1>
    {text && <p>{text}</p>}
  </div></div>
}
export function Photo({ src, alt, size = "(max-width: 700px) 100vw, 45vw", position, className = "", eager }) {
  const placeholder = !src || src.endsWith("/unavailable.svg")
  return <div className={["photo", placeholder && "photo-placeholder", className].filter(Boolean).join(" ")}><HotelImage src={src} alt={alt} sizes={size} fill loading={eager ? "eager" : undefined} style={position ? { objectPosition: position } : undefined} /></div>
}
export function Hero({ name }) {
  return <>
    <section className="hero">
      <div className="hero-photo">
        <HotelImage src="/images/hotel/guest-room.jpeg" alt="Guest room at The Grand Hotel Chaman" fill sizes="(max-width: 760px) 100vw, 74vw" preload style={{ objectPosition: "center 59%" }} />
      </div>
      <div className="shell hero-content">
        <p className="eyebrow"><span /> WELCOME TO BASTI</p>
        <h1>The Grand<br />Hotel Chaman</h1>
        <p>Book a room, explore the hotel, or plan your next occasion with {name === "The Grand Hotel Chaman" ? "us" : name}.</p>
        <div className="actions">
          <Link className="button gold" href="/booking">Book Your Stay <ArrowRight className="button-arrow" size={18} aria-hidden="true" /></Link>
          <Link className="button outline-light" href="/rooms">Explore Rooms</Link>
        </div>
      </div>
    </section>
    <div className="shell search-wrap"><StayForm compact /></div>
  </>
}
export function RoomCards({ categories = ROOM_CATEGORIES }) {
  return <div className="room-grid">
    {categories.map(room => <article className="listing-card" key={room.type}>
      <Photo src={room.image} alt={room.type === "AC" ? "Air-conditioned hotel room with double bed" : "Non-AC room photograph unavailable"} position={room.type === "AC" ? "center 55%" : undefined} />
      <div className="card-body">
        <div className="card-heading"><h3>{room.title}</h3><span className="rate">{room.priceInPaise ? <><strong>{currency(room.priceInPaise)}</strong> / night</> : "Check rates for your dates"}</span></div>
        <p>{room.description}</p>
        <div className="feature-row">{room.type === "AC" ? <><Snowflake size={17} /> Air conditioning</> : <><BedDouble size={17} /> Non-air-conditioned</>}
          <span>· {room.capacity ? "Up to " + room.capacity + " guests" : "Capacity varies by room"}</span></div>
        <div className="card-actions"><Link className="text-link" href={"/rooms/" + room.slug}>View Details <ArrowRight className="button-arrow" size={16} aria-hidden="true" /></Link><Link className="button outline" href={"/booking?roomType=" + room.type}>Book Now</Link></div>
      </div>
    </article>)}
  </div>
}
export function ServicesGrid({ list, cart = false }) {
  if (!list) return <div className="stack" role="alert"><p>We could not load the service catalogue. Please try again.</p><RetryServices /></div>
  if (!list.length) return <p className="empty" role="status">Hotel services are currently being updated. Please contact us for enquiries.</p>
  return <div className="service-grid">
    {list.map(service => <article className="listing-card" key={service.slug}>
      <Photo src={service.images[0] || "/images/services/unavailable.svg"} alt={!service.images[0] || service.images[0].endsWith("/unavailable.svg") ? "Photograph unavailable for " + service.name : service.name + " at The Grand Hotel Chaman"} size="(max-width: 590px) 100vw, (max-width: 950px) 50vw, 33vw" />
      <div className="card-body">
        <h3>{service.name}</h3><p>{service.description}</p>
        <p className="service-rate">{service.priceInPaise ? currency(service.priceInPaise) : "Contact for Pricing"}</p>
        <div className="card-actions"><Link className="text-link" href={"/services/" + service.slug}>View Details <ArrowRight className="button-arrow" size={16} aria-hidden="true" /></Link>
          <Link className="button outline" href={"/services/" + service.slug + "#enquire"}>Enquire Now</Link>
          {cart && <AddService slug={service.slug} />}</div>
      </div>
    </article>)}
  </div>
}
export function GalleryGrid({ all = false }) {
  return <div className={"gallery-grid" + (all ? " all" : "")}>
    {GALLERY.slice(0, all ? 4 : 3).map(([src, alt], i) => <figure key={src}>
      <Photo src={src} alt={alt} size="(max-width: 700px) 90vw, 35vw" position={i === 2 ? "center 62%" : undefined} />
      {all && <figcaption>{alt}</figcaption>}
    </figure>)}
  </div>
}
export function ContactDetails({ settings }) {
  const contacts = [
    [MapPin, "Address", settings.address],
    [Phone, "Phone", settings.contactNumber, settings.contactNumber && "tel:" + settings.contactNumber],
    [Mail, "Email", settings.contactEmail, settings.contactEmail && "mailto:" + settings.contactEmail],
    [MessageCircle, "WhatsApp", settings.whatsappNumber, settings.whatsappNumber && "https://wa.me/" + settings.whatsappNumber.replace(/\D/g, "")],
    [Clock3, "Check-in", ARRIVAL + " IST"],
    [CalendarDays, "Check-out", DEPARTURE + " IST"]
  ]
  return <div className="contact-items">
    {contacts.filter(([, , value]) => value).map(([Icon, label, value, href]) => <div key={label}><Icon size={21} /><div><strong>{label}</strong>{href ? <a href={href}>{value}</a> : <p>{value}</p>}</div></div>)}
    {settings.directionsUrl && <a className="text-link" href={settings.directionsUrl}>Get directions <ArrowRight size={16} /></a>}
  </div>
}
export function Footer({ settings }) {
  return <footer className="site-footer"><div className="shell">
    <div className="footer-grid">
      <div><Brand name={settings.hotelName} /><p>Rooms, dining enquiries and celebrations in Basti.</p></div>
      <nav aria-label="Footer navigation"><h2>Explore</h2>{SITE_LINKS.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
      <FooterReservations />
      <div><h2>Contact</h2><ContactDetails settings={settings} /></div>
    </div>
    <div className="footer-bottom"><p>© {new Date().getFullYear()} {settings.hotelName}</p><div><Link href="/policies">Booking Policies</Link><Link href="/privacy">Privacy Policy</Link></div></div>
  </div></footer>
}

