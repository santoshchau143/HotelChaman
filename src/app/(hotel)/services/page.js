import { ServiceCartLink } from "@/components/service-cart"
import { activeServices } from "@/lib/public-content"
import { PageIntro, ServicesGrid } from "@/components/site"
export const metadata = { title: "Services" }
export default async function Services() {
  return <><PageIntro eyebrow="DINING & EVENTS" title="Hotel services" text="Tell us what you’re planning and the hotel will follow up on your enquiry." /><section aria-label="Hotel services" className="shell section"><div className="actions"><ServiceCartLink /></div><ServicesGrid list={await activeServices()} cart /></section></>
}

