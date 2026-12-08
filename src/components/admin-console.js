"use client"
import { HOTEL_POLICY } from "@/config/hotel-policy"
import Link from "next/link"
import { useState } from "react"
import { currency, HOTEL_ADDRESS, HOTEL_NAME } from "@/config/hotel"
import { api, formValues, statusText } from "./client-api"
import { useAction, useResource } from "./client-hooks"
import { ChangePassword, FormFeedback } from "./auth-forms"
import { BookingRecord, Pagination, Status } from "./booking-client"
import { adminApi, BookingControls, Choice, EnquiryItem, enquiryStates, GuestItem, NotificationItem, options, PaymentItem, RoomEditor, ServiceEditor } from "./admin-records"
import { localToday } from "./stay-form"

const metrics = [
  ["totalRooms", "Operational inventory"], ["acRooms", "AC rooms"], ["nonAcRooms", "Non-AC rooms"], ["inactiveRooms", "Inactive rooms"], ["bookedRooms", "Booked rooms on date"], ["archivedRooms", "Archived rooms"], ["activeRooms", "Active rooms"], ["maintenanceRooms", "Under maintenance"], ["availableRooms", "Available on date"],
  ["totalBookings", "Bookings"], ["confirmedBookings", "Confirmed bookings"], ["checkIns", "Upcoming check-ins"], ["checkOuts", "Upcoming check-outs"],
  ["cancelledBookings", "Cancelled bookings"], ["guests", "Guests"], ["revenueInPaise", "Verified revenue"], ["counterDue", "Counter payments due"], ["enquiries", "Service enquiries"]
]
export function Dashboard() {
  const [day, setDay] = useState(localToday)
  const data = useResource(adminApi + "dashboard?date=" + day)
  return <><h1>Dashboard</h1><label className="inline-date">Availability date<input type="date" value={day} onChange={event => setDay(event.target.value || localToday())} /></label>
    <FormFeedback error={data.error} />
    {data.loading && <div className="skeleton" role="status" aria-label="Loading dashboard" />}
    {data.value && <>
      <div className="metric-grid">{metrics.map(([key, name]) => <div className="record metric" key={key}>{name}<strong>{key === "revenueInPaise" ? currency(data.value[key]) : data.value[key]}</strong></div>)}</div>
      <section className="panel"><h2>Recent activity</h2>
        <div className="record-list">{data.value.recent.length ? data.value.recent.map(item => <article className="record" key={item._id}><h3>{item.title}</h3><p>{item.message}</p></article>) : <p className="empty">No recent activity.</p>}</div>
      </section>
    </>}
  </>
}
const states = {
  rooms: [["roomType", "Room category", ["AC", "NON_AC"]], ["status", "Status", ["ACTIVE", "MAINTENANCE", "INACTIVE"]]],
  bookings: [["roomType", "Room category", ["AC", "NON_AC"]], ["status", "Booking status", ["PENDING_PAYMENT", "CONFIRMED", "CANCELLED", "EXPIRED", "CHECKED_IN", "CHECKED_OUT", "REQUIRES_REVIEW"]], ["paymentStatus", "Payment status", ["UNPAID", "PENDING", "PAID", "FAILED", "REFUND_PENDING", "REFUNDED"]]],
  payments: [["status", "Payment status", ["PENDING", "FAILED", "RECEIVED", "REQUIRES_REVIEW", "CANCELLED"]], ["provider", "Payment provider", ["COUNTER", "RAZORPAY"]], ["refundStatus", "Refund status", ["NONE", "PENDING", "PARTIAL", "REFUNDED"]]],
  enquiries: [["status", "Enquiry status", enquiryStates]]
}
const titles = { services: "Services", rooms: "Rooms", bookings: "Bookings", guests: "Guests", payments: "Payments", enquiries: "Enquiries", notifications: "Notifications" }

export function Management({ entity, selection = {} }) {
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(selection)
  const [edit, setEdit] = useState(null)
  const [updated, setUpdated] = useState(false)
  const params = new URLSearchParams(Object.entries({ ...filters, page }).filter(([, value]) => value)).toString()
  const privateSearch = entity === "bookings" && filters.search
  const data = useResource(adminApi + entity + (privateSearch ? "" : "?" + params), undefined,
    privateSearch ? JSON.stringify(Object.fromEntries(new URLSearchParams(params))) : undefined)
  const serviceOptions = useResource(entity === "enquiries" ? "/api/services" : null)
  function change() { setUpdated(true); data.reload() }
  function submit(event) {
    event.preventDefault()
    setPage(1)
    setUpdated(false)
    setFilters({ ...selection, ...formValues(event) })
  }
  function render(item) {
    if (entity === "rooms") return <article className="record" key={item._id}><div className="toolbar"><h3>{item.roomNumber} · {item.title}</h3><Status value={item.operationalStatus} /></div>
      <p>{statusText(item.roomType)} · {currency(item.priceInPaise)} / night · Capacity {item.capacity}
        {item.isDemo ? " · Development fixture" : item.isProvisional ? " · Provisional development inventory" : ""}</p>
      {item.archivedAt ? <Link className="text-link" href={"/admin/bookings?roomId=" + item._id}>Booking History</Link> : edit?._id === item._id ? <RoomEditor room={item} close={() => setEdit(null)} saved={change} /> : <div className="actions"><button type="button" className="button outline" onClick={() => setEdit(item)}>Edit Room</button>
        <Link className="text-link" href={"/admin/bookings?roomId=" + item._id}>Booking History</Link></div>}
    </article>
    if (entity === "services") return <article className="record" key={item._id}><div className="toolbar"><h3>{item.name}</h3><Status value={item.isActive ? "ACTIVE" : "INACTIVE"} /></div>
      <p>{item.description}</p><p>{item.priceInPaise ? currency(item.priceInPaise) : "Contact for Pricing"}</p>
      {edit?._id === item._id ? <ServiceEditor service={item} saved={change} close={() => setEdit(null)} /> : <button className="button outline" type="button" onClick={() => setEdit(item)}>Edit Service</button>}</article>
    if (entity === "bookings") return <div className="record" key={item._id}><BookingRecord booking={item} controls={false} /><p>{item.guestName}</p><p>Registered mobile · {item.guestMobile ?? "Not available."}</p><BookingControls item={item} changed={change} /></div>
    if (entity === "guests") return <GuestItem key={item._id} item={item} changed={change} />
    if (entity === "enquiries") return <EnquiryItem key={item._id} item={item} changed={change} />
    if (entity === "payments") return <PaymentItem key={item._id} item={item} changed={change} />
    return <NotificationItem key={item._id} item={item} changed={change} />
  }
  return <><div className="toolbar"><h1>{titles[entity]}</h1>{["rooms", "services"].includes(entity) && <button type="button" className="button dark" onClick={() => setEdit(edit === "new" ? null : "new")}>{entity === "rooms" ? "Add Room" : "Add Service"}</button>}</div>
    {edit === "new" && <section className="panel">{entity === "rooms" ? <><h2>Add a room</h2><RoomEditor close={() => setEdit(null)} saved={change} /></> : <><h2>Add a service</h2><ServiceEditor close={() => setEdit(null)} saved={change} /></>}</section>}
    {entity !== "notifications" && <form className="filters" method="post" onSubmit={submit}>
      <label>Search<input name="search" type="search" maxLength={100} placeholder={entity === "bookings" ? "Booking ID, guest, room or mobile" : undefined} /></label>
      {(states[entity] || []).map(([key, label, values]) => <Choice key={key} name={key} label={label} items={options(values)} placeholder="All" />)}
      {entity === "enquiries" && <Choice label="Service" name="serviceId" placeholder="All services" items={(serviceOptions.value || []).map(item => [item._id, item.name])} />}
      {entity === "rooms" && <Choice label="Inventory" name="archived" items={[["", "Operational"], ["true", "Archived"]]} />}
      {entity === "bookings" && <label>Stay date<input name="date" type="date" /></label>}
      <button className="button dark" type="submit">Apply Filters</button>
    </form>}
    <FormFeedback error={data.error} message={updated ? "Changes saved." : ""} />
    {data.loading && <div className="skeleton" role="status" aria-label="Loading records" />}
    {data.value?.items.length === 0 && <p className="empty">No matching records.</p>}
    {data.value && <><div className="record-list">{data.value.items.map(render)}</div><Pagination {...data.value} onPage={setPage} /></>}
  </>
}

function SettingsEditor({ initial }) {
  const action = useAction()
  const [message, setMessage] = useState("")
  return <form className="panel stack-form" method="post" onSubmit={event => {
    event.preventDefault()
    const values = formValues(event)
    setMessage("")
    action.run(async () => {
      await api(adminApi + "settings", { method: "PATCH", data: { ...values, allowGuestCancellation: values.allowGuestCancellation === "on" } })
      setMessage("Settings saved.")
    })
  }}>
    <h2>Hotel information</h2>
    <label>Hotel name<input name="hotelName" defaultValue={initial?.hotelName || HOTEL_NAME} required maxLength={100} /></label>
    <label>Address<input name="address" defaultValue={initial?.address ?? HOTEL_ADDRESS} maxLength={350} /></label>
    <div className="form-row"><label>Contact number<input type="tel" name="contactNumber" defaultValue={initial?.contactNumber} /></label>
      <label>Contact email<input type="email" name="contactEmail" defaultValue={initial?.contactEmail} /></label></div>
    <div className="form-row"><label>WhatsApp number<input type="tel" name="whatsappNumber" defaultValue={initial?.whatsappNumber} /></label>
      <label>Google Maps directions URL<input type="url" name="directionsUrl" defaultValue={initial?.directionsUrl} /></label></div>
    <div className="form-row"><label>Check-in time<input type="time" name="checkInTime" value={HOTEL_POLICY.checkInTime} readOnly /></label>
      <label>Check-out time<input type="time" name="checkOutTime" value={HOTEL_POLICY.checkOutTime} readOnly /></label></div>
    <label>Booking policy<textarea name="bookingPolicy" rows="3" defaultValue={initial?.bookingPolicy} /></label>
    <label>Cancellation policy<textarea name="cancellationPolicy" rows="3" defaultValue={initial?.cancellationPolicy} /></label>
    <label>Privacy policy<textarea name="privacyPolicy" rows="3" defaultValue={initial?.privacyPolicy} /></label>
    <label className="payment-choice"><input type="checkbox" name="allowGuestCancellation" defaultChecked={initial?.allowGuestCancellation} /> Allow guest cancellation online</label>
    <div className="form-row"><label>Cancellation lead time (hours)<input type="number" name="cancellationLeadHours" min="0" max="8760" defaultValue={initial?.cancellationLeadHours ?? 0} required /></label>
      <label>Tax rate (basis points)<input type="number" name="taxBasisPoints" min="0" max="10000" defaultValue={initial?.taxBasisPoints ?? 0} required /><span className="field-help">100 basis points = 1%.</span></label></div>
    <FormFeedback error={action.error} message={message} />
    <button className="button dark" type="submit" disabled={action.pending}>{action.pending ? "Saving…" : "Save Settings"}</button>
  </form>
}
export function Settings() {
  const data = useResource(adminApi + "settings")
  return <><h1>Settings</h1><FormFeedback error={data.error} />
    {data.loading && <div className="skeleton" role="status" aria-label="Loading settings" />}
    {data.value !== undefined && <div className="dashboard-grid"><SettingsEditor initial={data.value} />
      <aside className="panel stack"><h2>Change admin password</h2><ChangePassword type="admin" /></aside></div>}
  </>
}

