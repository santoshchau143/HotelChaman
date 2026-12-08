import { ContactDetails, PageIntro, Photo } from "@/components/site"
import { publicSettings } from "@/lib/public-content"
export const metadata = { title: "Contact" }
export default async function Contact() {
  const settings = await publicSettings()
  return <><PageIntro eyebrow="GET IN TOUCH" title="Contact the hotel" text="Get in touch about room bookings, dining or an event enquiry." />
    <section className="shell section split">
      <div className="contact-panel"><h2>{settings.hotelName}</h2><ContactDetails settings={settings} /></div>
      <Photo src="/images/hotel/exterior.jpeg" alt="Outdoor space at the hotel" eager />
    </section></>
}

