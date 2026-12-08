import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { ContactDetails, GalleryGrid, Heading, Hero, Photo, RoomCards, ServicesGrid } from "@/components/site"
import { activeServices, publicSettings, roomCategories } from "@/lib/public-content"

export default async function Home() {
  const [settings, services, categories] = await Promise.all([publicSettings(), activeServices(), roomCategories()])
  return <>
    <Hero name={settings.hotelName} />
    <section className="shell section rooms-home">
      <div className="section-top">
        <Heading eyebrow="YOUR STAY" title="Find your room" text="Choose between AC and Non-AC rooms for your stay in Basti." />
        <Link className="text-link" href="/rooms">View all rooms <ArrowRight size={17} /></Link>
      </div>
      <RoomCards categories={categories} />
    </section>
    <section className="section tint dining-section" aria-label="Dining & Events"><div className="shell">
      <Heading eyebrow="DINING & EVENTS" title="Plan your occasion" text="Enquire about dining, celebrations and meetings at the hotel." />
      <ServicesGrid list={services} />
      <div className="services-cta"><Link className="button dark" href="/services">View All Services <ArrowRight className="button-arrow" size={17} aria-hidden="true" /></Link></div>
    </div></section>
    <section className="section shell split">
      <Photo src="/images/hotel/exterior.jpeg" alt="Illuminated outdoor event setup at the hotel" position="center 51%" />
      <div><Heading eyebrow="THE HOTEL" title="Stay and celebrate in Basti" text="The Grand Hotel Chaman offers AC and Non-AC rooms and takes enquiries for dining, meetings and private events." /><Link className="text-link" href="/about">About the hotel <ArrowRight size={17} /></Link></div>
    </section>
    <section className="section tint"><div className="shell">
      <div className="section-top"><Heading eyebrow="HOTEL GALLERY" title="A look around" /><Link className="text-link" href="/gallery">View gallery <ArrowRight size={17} /></Link></div>
      <GalleryGrid />
    </div></section>
    <section className="section shell split contact-home">
      <div><Heading eyebrow="FIND US" title="Contact the hotel" text="Get in touch about a stay or service enquiry." /><Link className="text-link" href="/contact">Contact information <ArrowRight size={17} /></Link></div>
      <ContactDetails settings={settings} />
    </section>
  </>
}

