"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSyncExternalStore } from "react"
import { EnquiryForm } from "./enquiry-form"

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
  try { sessionStorage.setItem(key, JSON.stringify(list)); window.dispatchEvent(new Event(event)) } catch {}
}

export function ServiceCartLink() {
  const cart = useCart()
  return <Link className="button outline" href="/services/cart">Service Cart{cart.length ? " (" + cart.length + ")" : ""}</Link>
}

export function AddService({ slug }) {
  const cart = useCart()
  const added = cart.includes(slug)
  return <button className="button outline" type="button" disabled={added} onClick={() => save([...new Set([...cart, slug])])}>
    {added ? "Added to Service Cart" : "Add to Service Cart"}
  </button>
}

export function RetryServices() {
  const router = useRouter()
  return <button className="button outline" type="button" onClick={() => router.refresh()}>Try Again</button>
}

export function ServiceCart({ services }) {
  const cart = useCart()
  if (!services) return <div role="alert"><p>We could not load the service catalogue. Please try again.</p><RetryServices /></div>
  return <div className="stack">
    <p>Each service enquiry is sent separately. The hotel will confirm availability and pricing.</p>
    {!cart.length && <p>Your service cart is empty.</p>}
    {cart.map(slug => {
      const service = services.find(item => item.slug === slug)
      return <article key={slug} className="record stack">
        <div className="toolbar"><h2>{service?.name || "Service unavailable"}</h2>
          <button type="button" className="button outline" onClick={() => save(cart.filter(item => item !== slug))}>Remove{service && " " + service.name}</button></div>
        {service && <EnquiryForm slug={service.slug} name={service.name} returnPath="/services/cart" />}
      </article>
    })}
    <div className="actions"><Link className="button outline" href="/services">Continue Browsing Services</Link></div>
  </div>
}
