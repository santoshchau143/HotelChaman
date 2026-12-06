import { notFound } from "next/navigation"
import { activeServices } from "@/lib/public-content"
import { PageIntro, Photo } from "@/components/site"
import { EnquiryForm } from "@/components/enquiry-form"
export default async function Service({ params }) {
  const { slug } = await params
  const list = await activeServices()
  const service = list?.find(item => item.slug === slug)
  if (!list) return <PageIntro title="Service details unavailable" text="Please try again shortly or contact the hotel." />
  if (!service) notFound()
  const photo = service.images[0] || "/images/services/unavailable.svg"
  return <><PageIntro eyebrow="HOTEL SERVICES" title={service.name} text={service.description} />
    <section className="shell section split section-form">
      <Photo src={photo} alt={photo.endsWith(".svg") ? "Service photograph unavailable" : "Event space at The Grand Hotel Chaman"} eager />
      <div><h2>Enquire about {service.name}</h2><p>An enquiry gives the hotel the details it needs to follow up and confirm availability.</p><EnquiryForm slug={slug} name={service.name} /></div>
    </section></>
}

