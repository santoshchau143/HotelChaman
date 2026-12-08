import Link from "next/link"
import { currency } from "@/config/hotel"
import { AddService, RetryServices, ServiceCartLink } from "@/components/service-cart"
import { notFound } from "next/navigation"
import { activeServices } from "@/lib/public-content"
import { PageIntro, Photo } from "@/components/site"
import { EnquiryForm } from "@/components/enquiry-form"
export default async function Service({ params }) {
  const { slug } = await params
  const list = await activeServices()
  const service = list?.find(item => item.slug === slug)
  if (!list) return <><PageIntro title="Service details unavailable" text="Please try again shortly or contact the hotel." /><section className="shell section"><RetryServices /></section></>
  if (!service) notFound()
  const photo = service.images[0] || "/images/services/unavailable.svg"
  return <><PageIntro eyebrow="HOTEL SERVICES" title={service.name} text={service.description} />
    <section className="shell section split section-form service-detail">
      <Photo src={photo} alt={photo.endsWith(".svg") ? "Service photograph unavailable" : service.name + " at The Grand Hotel Chaman"} eager />
      <div className="panel"><p className="service-rate">{service.priceInPaise ? currency(service.priceInPaise) : "Contact for Pricing"}</p>
        <div className="actions"><Link className="button dark" href="#enquire">Enquire Now</Link><AddService slug={slug} /><ServiceCartLink /></div>
        <h2 id="enquire">Enquire about {service.name}</h2><p>An enquiry gives the hotel the details it needs to follow up and confirm availability.</p><EnquiryForm slug={slug} name={service.name} /></div>
    </section></>
}

