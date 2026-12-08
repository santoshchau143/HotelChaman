"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, Plus, Trash2 } from "lucide-react"
import { useState, useSyncExternalStore } from "react"
import { EnquiryForm } from "./enquiry-form"
import { HotelImage } from "./hotel-image"
import { currency } from "@/config/hotel"

const key = "chaman-service-cart"
const event = "chaman-service-cart-change"
const read = () => {
  try { return sessionStorage.getItem(key) || "[]" } catch { return "[]" }
}
function subscribe(callback) {
  window.addEventListener(event, callback)
  return () => window.removeEventListener(event, callback)
}
function useCart() {
  const snapshot = useSyncExternalStore(subscribe, read, () => "[]")
  try {
    const list = JSON.parse(snapshot)
    return Array.isArray(list) ? list.filter(value => typeof value === "string") : []
  } catch { return [] }
}
function save(list) {
  try {
    sessionStorage.setItem(key, JSON.stringify(list))
    window.dispatchEvent(new Event(event))
    return true
  } catch { return false }
}

export function ServiceCartLink() {
  const cart = useCart()
  return <Link className="button outline" href="/services/cart">Service Cart{cart.length ? " (" + cart.length + ")" : ""}</Link>
}

export function AddService({ slug }) {
  const cart = useCart()
  const added = cart.includes(slug)
  const [feedback, setFeedback] = useState("")
  return <div className="cart-add">
    <button className="button outline" type="button" disabled={added} onClick={() => {
      const saved = save([...new Set([...cart, slug])])
      setFeedback(saved ? "Added to your service cart." : "Could not update your service cart.")
    }}>
      {added ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
      {added ? "Added to Service Cart" : "Add to Service Cart"}
    </button>
    <span className="sr-only" role="status">{feedback}</span>
  </div>
}

export function RetryServices() {
  const router = useRouter()
  return <button className="button outline" type="button" onClick={() => router.refresh()}>Try Again</button>
}

export function ServiceCart({ services }) {
  const cart = useCart()
  const [feedback, setFeedback] = useState("")
  if (!services) return <div role="alert"><p>We could not load the service catalogue. Please try again.</p><RetryServices /></div>
  return <div className="stack">
    <p>Each service enquiry is sent separately. The hotel will confirm availability and pricing.</p>
    {feedback && <p role="status">{feedback}</p>}
    {!cart.length && <p className="empty" role="status">Your service cart is empty.</p>}
    {cart.map(slug => {
      const service = services.find(item => item.slug === slug)
      const photo = service?.images?.[0] || "/images/services/unavailable.svg"
      const placeholder = photo.endsWith("/unavailable.svg")
      return <article key={slug} className="record stack">
        <div className="cart-item">
          <div className={"photo" + (placeholder ? " photo-placeholder" : "")}><HotelImage src={photo} fill sizes="(max-width: 490px) 100vw, 170px" alt={placeholder ? "Service photograph unavailable" : service.name} /></div>
          <div className="stack">
            <h2>{service?.name || "Service unavailable"}</h2>
            {service && <p>{service.priceInPaise ? currency(service.priceInPaise) : "Contact for Pricing"}</p>}
            <div><button type="button" className="button destructive" onClick={() => {
              const saved = save(cart.filter(item => item !== slug))
              setFeedback(saved ? (service?.name || "Service") + " removed from your cart." : "Could not update your service cart.")
            }}><Trash2 size={16} aria-hidden="true" /> Remove{service && " " + service.name}</button></div>
          </div>
        </div>
        {service && <EnquiryForm slug={service.slug} name={service.name} returnPath="/services/cart" />}
      </article>
    })}
    <div className="actions"><Link className="button outline" href="/services">Continue Browsing Services</Link></div>
  </div>
}
