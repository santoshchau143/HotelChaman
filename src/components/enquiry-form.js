"use client"
import { useRef, useState } from "react"
import { Send } from "lucide-react"
import { api, formValues } from "./client-api"
import { localToday } from "./stay-form"

export function EnquiryForm({ slug, name }) {
  const key = useRef(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [reference, setReference] = useState("")
  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const values = formValues(event)
    key.current ??= crypto.randomUUID()
    setPending(true)
    setError("")
    try {
      const data = await api("/api/enquiries", { method: "POST", data: { ...values, service: slug, idempotencyKey: key.current } })
      setReference(data.enquiryReference)
    } catch (error) { setError(error.message) } finally { setPending(false) }
  }
  if (reference) return <div className="success" role="status"><strong>Enquiry received</strong><p>Your reference is <b>{reference}</b>. The hotel will follow up about availability.</p></div>
  return <form className="stack-form" method="post" onSubmit={submit} onInput={() => { key.current = null }}>
    <label>Service<input value={name} readOnly /></label>
    <label>Full name<input name="fullName" autoComplete="name" minLength={2} maxLength={100} required /></label>
    <label>Mobile number<input name="phone" type="tel" autoComplete="tel" placeholder="+91" minLength={10} maxLength={22} required /></label>
    {slug !== "restaurant" && <div className="form-row">
      <label>Event date<input type="date" name="eventDate" min={localToday()} /></label>
      <label>Number of guests<input type="number" name="numberOfGuests" min="1" max="100000" /></label>
    </div>}
    <label>Message<textarea name="message" rows="4" minLength={5} maxLength={2500} required /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button type="submit" className="button dark" disabled={pending}><Send size={17} /> {pending ? "Sending…" : "Send Enquiry"}</button>
  </form>
}

