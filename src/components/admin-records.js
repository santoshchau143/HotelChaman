"use client"
import Link from "next/link"
import { useState } from "react"
import { currency } from "@/config/hotel"
import { api, formValues, statusText } from "./client-api"
import { useAction } from "./client-hooks"
import { FormFeedback } from "./auth-forms"
import { Status } from "./booking-client"

export const adminApi = "/api/admin/"
export const options = values => values.map(value => [value, statusText(value)])
export const enquiryStates = ["NEW", "CONTACTED", "IN_PROGRESS", "RESOLVED", "CLOSED"]
const stamp = value => value ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : ""

export function Choice({ label, name, items, value, placeholder }) {
  return <label>{label}<select name={name} defaultValue={value ?? ""}>
    {placeholder && <option value="">{placeholder}</option>}
    {items.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
  </select></label>
}

export function RoomEditor({ room, close, saved }) {
  const action = useAction()
  function submit(event) {
    event.preventDefault()
    const { priceInRupees, ...data } = formValues(event)
    const lines = input => input.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    action.run(async () => {
      const amount = /^(\d{0,7})(?:\.(\d{1,2}))?$/.exec(priceInRupees)
      if (!priceInRupees || !amount) throw new Error("Enter a nightly price in rupees with up to two decimal places.")
      const [, rupees, fraction = ""] = amount
      const priceInPaise = Number(rupees) * 100 + Number(fraction.padEnd(2, "0"))
      await api(adminApi + "rooms" + (room ? "/" + room._id : ""), {
        method: room ? "PATCH" : "POST", data: { ...data, priceInPaise, amenities: lines(data.amenities), images: lines(data.images), isActive: data.isActive === "on" }
      })
      saved()
      close()
    })
  }
  return <form className="stack-form" method="post" onSubmit={submit}>
    <div className="form-row"><label>Room number<input name="roomNumber" defaultValue={room?.roomNumber} required maxLength={32} /></label>
      <Choice label="Room category" name="roomType" items={options(["AC", "NON_AC"])} value={room?.roomType || "AC"} /></div>
    <label>Room title<input name="title" defaultValue={room?.title} required maxLength={100} /></label>
    <label>Description<textarea rows="3" name="description" defaultValue={room?.description} required maxLength={3000} /></label>
    <div className="form-row"><label>Nightly price (₹)<input type="number" name="priceInRupees" defaultValue={room ? (room.priceInPaise / 100).toFixed(2) : undefined} required min="0.01" max="1000000" step="0.01" /></label>
      <label>Guest capacity<input type="number" name="capacity" defaultValue={room?.capacity} required min="1" max="100" /></label></div>
    <label>Amenities, one per line<textarea rows="3" name="amenities" defaultValue={room?.amenities?.join("\n")} /></label>
    <label>Local image paths, one per line<textarea rows="2" name="images" placeholder="/images/rooms/ac.jpeg" defaultValue={room?.images?.join("\n")} /></label>
    <div className="form-row"><Choice label="Operational status" name="operationalStatus" items={options(["ACTIVE", "MAINTENANCE", "INACTIVE"])} value={room?.operationalStatus || "ACTIVE"} />
      <label className="payment-choice"><input name="isActive" type="checkbox" defaultChecked={room?.isActive ?? true} /> Active listing</label></div>
    <FormFeedback error={action.error} />
    <div className="actions"><button className="button dark" type="submit" disabled={action.pending}>{action.pending ? "Saving…" : "Save Room"}</button><button type="button" className="button outline" onClick={close}>Close</button></div>
  </form>
}

export function BookingControls({ item, changed, paymentOnly = false }) {
  const action = useAction()
  const [mode, setMode] = useState(null)
  const canCounter = item.paymentMethod === "PAY_AT_COUNTER" && item.paymentStatus === "UNPAID" && ["CONFIRMED", "CHECKED_IN"].includes(item.bookingStatus)
  const canRefund = item.paymentMethod === "PAY_AT_COUNTER" && item.paymentStatus === "REFUND_PENDING" && item.bookingStatus === "CANCELLED"
  const buttons = [
    ...(canCounter ? [["RECORD_COUNTER", "Record Counter Payment"]] : []),
    ...(canRefund ? [["RECORD_COUNTER_REFUND", "Record Counter Refund"]] : []),
    ...(!paymentOnly && item.bookingStatus === "CONFIRMED" ? [["CHECKED_IN", "Check In"]] : []),
    ...(!paymentOnly && item.bookingStatus === "CHECKED_IN" ? [["CHECKED_OUT", "Check Out"]] : []),
    ...(!paymentOnly && ["PENDING_PAYMENT", "CONFIRMED"].includes(item.bookingStatus) ? [["CANCELLED", "Cancel Booking"]] : [])
  ]
  function submit(event) {
    event.preventDefault()
    const values = formValues(event)
    action.run(async () => {
      await api(adminApi + "bookings/" + item._id, { method: "PATCH", data: { ...values, action: mode } })
      setMode(null)
      changed()
    })
  }
  return <><div className="actions">
    {buttons.map(([key, label]) => <button type="button" className="button outline" key={key} onClick={() => setMode(key)} aria-expanded={mode === key}>{label}</button>)}
    <Link href={"/admin/bookings/" + item._id + "/receipt"} className="text-link">{item.paymentStatus === "PAID" ? "View Receipt" : "View Booking Document"}</Link>
    <a href={adminApi + "bookings/" + item._id + "/receipt?format=pdf"} className="text-link" download>Download PDF</a>
  </div>
  {mode && <form className="stack-form" method="post" onSubmit={submit}>
    {mode === "CANCELLED" ? <label>Cancellation reason<textarea name="reason" required minLength={2} maxLength={500} /></label> : <p>{
      { RECORD_COUNTER: "Confirm the hotel has received the amount due.", RECORD_COUNTER_REFUND: "Confirm the hotel has refunded the full amount." }[mode] || "Confirm this booking status change."
    }</p>}
    <FormFeedback error={action.error} />
    <div className="actions"><button className="button dark" type="submit" disabled={action.pending}>{action.pending ? "Saving…" : "Confirm"}</button><button className="button outline" type="button" onClick={() => setMode(null)}>Close</button></div>
  </form>}</>
}

export function GuestItem({ item, changed }) {
  const action = useAction()
  const [confirm, setConfirm] = useState(false)
  return <article className="record"><div className="toolbar"><h3>{item.fullName}</h3><Status value={item.isActive ? "ACTIVE" : "INACTIVE"} /></div>
    <p>{item.phone} · {item.phoneVerifiedAt ? "Mobile verified" : "Mobile unverified"}</p>
    <div className="actions"><Link className="text-link" href={"/admin/bookings?guestId=" + item._id}>Booking History</Link>
      <button className="button outline" type="button" onClick={() => setConfirm(!confirm)} aria-expanded={confirm}>{item.isActive ? "Deactivate" : "Activate"}</button></div>
    {confirm && <div className="actions"><button className="button dark" disabled={action.pending} onClick={() => action.run(async () => {
      await api(adminApi + "guests/" + item._id, { method: "PATCH", data: { isActive: !item.isActive } })
      setConfirm(false)
      changed()
    })}>Confirm {item.isActive ? "Deactivation" : "Activation"}</button></div>}
    <FormFeedback error={action.error} />
  </article>
}
export function EnquiryItem({ item, changed }) {
  const action = useAction()
  return <article className="record"><div className="toolbar"><h3>{item.serviceId?.name || "Service enquiry"}</h3><Status value={item.status} /></div>
    <p>{item.enquiryReference} · {item.fullName} · <a className="text-link" href={"tel:" + item.phone}>{item.phone}</a></p>
    {item.eventDate && <p>Event date · {String(item.eventDate).slice(0, 10)}{item.eventTime && " at " + item.eventTime + " IST"}</p>}
    {!item.eventDate && item.eventTime && <p>Preferred time · {item.eventTime} IST</p>}
    {item.numberOfGuests && <p>Expected guests · {item.numberOfGuests}</p>}
    <p className="preserve-lines">{item.message}</p>
    {item.specialInstructions && <p className="preserve-lines">Special instructions · {item.specialInstructions}</p>}
    <details className="form-nav"><summary>Manage enquiry</summary><form className="stack-form" method="post" onSubmit={event => {
      event.preventDefault()
      const data = formValues(event)
      action.run(async () => {
        await api(adminApi + "enquiries/" + item._id, { method: "PATCH", data })
        changed()
      })
    }}>
      <Choice label="Status" name="status" value={item.status} items={options(enquiryStates)} />
      <label>Internal notes<textarea name="adminNotes" rows="3" maxLength={5000} defaultValue={item.adminNotes} /></label>
      <FormFeedback error={action.error} /><button type="submit" className="button dark" disabled={action.pending}>Save Enquiry</button>
    </form></details>
  </article>
}
export function PaymentItem({ item, changed }) {
  const action = useAction()
  const booking = item.bookingId
  const roomCategory = booking?.roomPriceSnapshot?.roomType || booking?.requestedRoomType
  return <article className="record"><div className="toolbar"><h3>{currency(item.amountInPaise)}</h3><Status value={item.status} /></div>
    <p>{booking?.bookingReference} · {booking?.guestName} · {statusText(item.method)}</p>
    {booking && <p>Room category · {roomCategory ? statusText(roomCategory) : booking.roomPriceSnapshot?.title}</p>}
    {item.providerOrderId && <p>Razorpay order · {item.providerOrderId}</p>}
    {item.providerPaymentId && <p>Razorpay payment · {item.providerPaymentId}</p>}
    {item.paidAt && <p>Received · {stamp(item.paidAt)}</p>}
    <p>Refund · {statusText(item.refundStatus)}{item.refundedAmountInPaise > 0 && " · " + currency(item.refundedAmountInPaise)}</p>
    {booking && <BookingControls item={{ ...booking, paymentMethod: item.method }} changed={changed} paymentOnly />}
    {item.providerPaymentId && <div className="actions"><button className="button outline" disabled={action.pending} onClick={() => action.run(async () => {
      await api(adminApi + "payments/reconcile", { method: "POST", data: { paymentId: item.providerPaymentId } })
      changed()
    })}>Verify with Razorpay</button></div>}
    <FormFeedback error={action.error} />
  </article>
}
export function NotificationItem({ item, changed }) {
  const action = useAction()
  return <article className="record"><div className="toolbar"><h3>{item.title}</h3><span className="pill">{item.readAt ? "Read" : "Unread"}</span></div><p>{item.message}</p><p>{stamp(item.createdAt)}</p>
    {item.enquiry && <div className="stack"><p>{item.enquiry.fullName} · {item.enquiry.phone}{item.enquiry.eventDate && " · " + String(item.enquiry.eventDate).slice(0, 10)}</p>
      <Link className="text-link" href={"/admin/enquiries?id=" + item.enquiry._id}>Open Enquiry</Link></div>}
    {!item.readAt && <div className="actions"><button className="button outline" disabled={action.pending} onClick={() => action.run(async () => {
      await api(adminApi + "notifications/" + item._id, { method: "PATCH" })
      window.dispatchEvent(new Event("chaman-notifications-read"))
      changed()
    })}>Mark as Read</button></div>}<FormFeedback error={action.error} />
  </article>
}


export function ServiceEditor({ service, saved, close }) {
  const action = useAction()
  function submit(event) {
    event.preventDefault()
    const { price, ...data } = formValues(event)
    action.run(async () => {
      const money = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(price)
      if (price && !money) throw new Error("Enter a price with up to two decimal places.")
      const priceInPaise = money ? Number(money[1]) * 100 + Number((money[2] || "").padEnd(2, "0")) : null
      await api(adminApi + "services" + (service ? "/" + service._id : ""), { method: service ? "PATCH" : "POST",
        data: { ...data, priceInPaise, isActive: data.isActive === "on", images: data.images.split(/\r?\n/).map(item => item.trim()).filter(Boolean) } })
      saved()
      close()
    })
  }
  return <form className="stack-form" method="post" onSubmit={submit}>
    {!service && <label>Service slug<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required maxLength={80} /></label>}
    <label>Service name<input name="name" defaultValue={service?.name} required maxLength={100} /></label>
    <label>Description<textarea name="description" defaultValue={service?.description} required maxLength={3000} /></label>
    <label>Local image paths, one per line<textarea name="images" defaultValue={service?.images?.join("\n")} /></label>
    <div className="form-row"><label>Confirmed price (₹)<input name="price" type="number" min="0.01" max="1000000" step="0.01" defaultValue={service?.priceInPaise ? (service.priceInPaise / 100).toFixed(2) : ""} /></label>
      <label>Display order<input name="displayOrder" type="number" min="0" max="100000" defaultValue={service?.displayOrder ?? 0} required /></label></div>
    <label className="payment-choice"><input type="checkbox" name="isActive" defaultChecked={service?.isActive ?? false} /> Active listing</label>
    <FormFeedback error={action.error} />
    <div className="actions"><button className="button dark" disabled={action.pending}>Save Service</button><button type="button" className="button outline" onClick={close}>Close</button></div>
  </form>
}
