"use client"

import Link from "next/link"
import { useState, useSyncExternalStore } from "react"
import { Send } from "lucide-react"
import { api, formValues } from "./client-api"
import { useAction } from "./client-hooks"
import { useGuestSession } from "./guest-session"
import { localToday } from "./stay-form"

const noSubscribe = () => () => {}
const emptyDraft = () => "{}"

export function EnquiryForm({ slug, name, returnPath = "/services/" + slug }) {
  const { guest } = useGuestSession()
  const storageKey = "chaman-service-enquiry:" + slug
  const snapshot = useSyncExternalStore(noSubscribe, () => {
    try { return sessionStorage.getItem(storageKey) || "{}" } catch { return "{}" }
  }, emptyDraft)
  let draft = {}
  try { draft = JSON.parse(snapshot) || {} } catch {}
  const action = useAction()
  const [review, setReview] = useState(null)
  const [reference, setReference] = useState("")

  function store(values) {
    try { sessionStorage.setItem(storageKey, JSON.stringify(values)) } catch {}
  }
  function submit() {
    action.run(async () => {
      const data = await api("/api/enquiries", { method: "POST", data: review })
      try { sessionStorage.removeItem(storageKey) } catch {}
      setReference(data.enquiryReference)
    })
  }
  if (reference) return <div className="success" role="status"><strong>Enquiry received</strong>
    <p>Your enquiry has been submitted successfully. Our hotel team will contact you to discuss availability and arrangements.</p>
    <p>Your reference is <b>{reference}</b>.</p>{guest && <Link className="text-link" href="/profile#enquiries">View Your Enquiries</Link>}</div>
  if (review) return <div className="stack">
    <h3>Review enquiry</h3>
    <p>{name} · {review.fullName} · {review.phone}</p>
    {(review.eventDate || review.eventTime || review.numberOfGuests) && <p>{[review.eventDate, review.eventTime && review.eventTime + " IST",
      review.numberOfGuests && review.numberOfGuests + " guests"].filter(Boolean).join(" · ")}</p>}
    <p className="preserve-lines">{review.message}</p>
    {review.specialInstructions && <p className="preserve-lines">{review.specialInstructions}</p>}
    <p>The hotel will contact you to discuss availability. There is no payment for this enquiry.</p>
    {action.error && <p className="error" role="alert">{action.error.message}</p>}
    <div className="actions"><button className="button outline" type="button" disabled={action.pending} onClick={() => setReview(null)}>Edit Enquiry</button>
      <button className="button dark" type="button" disabled={action.pending} onClick={submit}><Send size={17} /> {action.pending ? "Sending…" : "Send Enquiry"}</button></div>
  </div>
  return <form className="stack-form" method="post" onInput={event => {
    const values = formValues(event)
    if (guest) { delete values.phone; delete values.fullName }
    store(values)
  }} onSubmit={event => {
    event.preventDefault()
    const values = formValues(event)
    const cached = readStored(storageKey)
    const idempotencyKey = cached.idempotencyKey || crypto.randomUUID()
    const { phone, fullName, ...details } = values
    store(guest ? { ...details, idempotencyKey } : { ...values, idempotencyKey })
    setReview({ ...values, service: slug, idempotencyKey })
  }}>
    <label>Service<input value={name} readOnly /></label>
    <label>Full name<input key={guest?._id || "name"} name="fullName" autoComplete="name" defaultValue={guest?.fullName || draft.fullName || ""} readOnly={Boolean(guest)} minLength={2} maxLength={100} required /></label>
    <label>Mobile number<input key={guest?._id || "mobile"} name="phone" type="tel" autoComplete="tel" placeholder="+91" defaultValue={guest?.phone || draft.phone || ""} readOnly={Boolean(guest)} minLength={10} maxLength={22} required /></label>
    <div className="form-row"><label>Event date<input type="date" name="eventDate" min={localToday()} defaultValue={draft.eventDate || ""} /></label>
      <label>Event time (IST)<input type="time" name="eventTime" defaultValue={draft.eventTime || ""} /></label></div>
    <label>Number of guests<input type="number" name="numberOfGuests" min="1" max="100000" defaultValue={draft.numberOfGuests || ""} /></label>
    <label>Message<textarea name="message" rows="4" minLength={5} maxLength={2500} defaultValue={draft.message || ""} required /></label>
    <label>Special instructions<textarea name="specialInstructions" rows="2" maxLength={1500} defaultValue={draft.specialInstructions || ""} /></label>
    <div className="actions"><button type="submit" className="button dark">Review Enquiry</button>
      {!guest && <Link className="text-link" href={"/login?next=" + encodeURIComponent(returnPath)}>Sign In to Save to Your Profile</Link>}</div>
  </form>
}

function readStored(storageKey) {
  try { return JSON.parse(sessionStorage.getItem(storageKey) || "{}") || {} } catch { return {} }
}
