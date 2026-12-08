"use client"
import { arrivalLabel, bookingArrival, bookingDeparture, departureLabel, TIMING_NOTICE } from "@/config/hotel-policy"
import { StayTimings } from "./stay-timings"
import { HotelImage } from "./hotel-image"
import Link from "next/link"
import { ArrowRight, Check, CreditCard, Download, Hotel, Printer } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useRef } from "react"
import { currency, ROOM_CATEGORIES } from "@/config/hotel"
import { api, formValues, statusText } from "./client-api"
import { FormFeedback } from "./auth-forms"
import { useAction, useResource } from "./client-hooks"
import { StayForm } from "./stay-form"

export const shortDate = value => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value)) : ""
const guestLogin = path => "/login?next=" + encodeURIComponent(path)
export function Status({ value }) {
  const variant = ["PAID", "CONFIRMED", "CHECKED_IN", "ACTIVE", "RECEIVED"].includes(value) ? " good" : ["FAILED", "CANCELLED", "EXPIRED", "REQUIRES_REVIEW", "REFUND_PENDING"].includes(value) ? " warn" : ""
  return <span className={"pill" + variant}>{statusText(value)}</span>
}
export function Definition({ rows }) {
  return <dl className="definition">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}
export function Pagination({ page, total, limit, onPage }) {
  if (total <= limit) return null
  return <nav className="actions" aria-label="Pagination">
    <button type="button" className="button outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
    <span>Page {page} of {Math.ceil(total / limit)}</span>
    <button type="button" className="button outline" disabled={page * limit >= total} onClick={() => onPage(page + 1)}>Next</button>
  </nav>
}
function searchParams(selection) {
  return new URLSearchParams(Object.entries(selection).filter(([, value]) => value)).toString()
}
export function Availability({ selection }) {
  const query = searchParams(selection)
  return <><StayForm key={"form:" + query} selection={selection} /><RoomResults key={"results:" + query} selection={selection} query={query} /></>
}

function RoomResults({ selection, query }) {
  const request = useResource(selection.checkInDate && selection.checkOutDate ? "/api/rooms/availability?" + query : null)
  const [openCategory, setOpenCategory] = useState(null)
  const [roomId, setRoomId] = useState(null)
  const router = useRouter()
  const groups = ROOM_CATEGORIES.filter(category => !selection.roomType || category.type === selection.roomType).map(category => ({
    ...category, rooms: (request.value || []).filter(room => room.roomType === category.type)
  }))
  return <section className="booking-results" aria-label="Availability results">
    {request.loading && <div className="skeleton" role="status" aria-label="Searching availability" />}
    <FormFeedback error={request.error} />
    {request.value && <><h2>Available rooms</h2><StayTimings /><div className="record-list">
      {groups.map(category => {
        const cheapest = category.rooms[0]
        const count = category.rooms.length
        const open = openCategory === category.type
        const selected = open && category.rooms.find(room => room._id === roomId)
        return <article className="record stack" key={category.type}>
          <div className="toolbar"><h3>{category.title}</h3>{cheapest && <span className="rate">From <strong>{currency(cheapest.priceInPaise)}</strong> / night</span>}</div>
          {count ? <>
            <p>{count} {count === 1 ? "room" : "rooms"} available for your dates</p>
            <div className="actions"><button className="button dark" type="button" aria-expanded={open} aria-controls={"rooms-" + category.type}
              onClick={() => { setOpenCategory(open ? null : category.type); setRoomId(null) }}>Select Room <ArrowRight size={17} /></button></div>
            <div id={"rooms-" + category.type} hidden={!open}>
              {open && <form className="stack" onSubmit={event => {
                event.preventDefault()
                if (selected) router.push("/checkout?" + searchParams({ ...selection, roomType: category.type, roomId: selected._id, roomNumber: selected.roomNumber }))
              }}>
                <fieldset className="room-picker"><legend>Choose a {category.title} number</legend>
                  <div className="room-options">{category.rooms.map(room => <label className="room-option" key={room._id}>
                    <span className="room-option-heading"><input type="radio" name="roomId" value={room._id} checked={roomId === room._id}
                      onChange={() => setRoomId(room._id)} aria-label={"Room " + room.roomNumber} />
                      <strong>Room {room.roomNumber}</strong><span className="pill good">{roomId === room._id ? <><Check size={14} aria-hidden="true" /> Selected</> : "Available"}</span></span>
                    <span className={"photo room-option-photo" + (!room.images?.[0] || room.images[0].endsWith("/unavailable.svg") ? " photo-placeholder" : "")}><HotelImage src={room.images?.[0] || "/images/rooms/unavailable.svg"} alt={room.images?.[0] && !room.images[0].endsWith("/unavailable.svg") ? room.title : "Room photograph unavailable"} fill sizes="(max-width: 620px) 100vw, 360px" /></span>
                    <span>{category.title} · Up to {room.capacity} {room.capacity === 1 ? "guest" : "guests"}</span>
                    {room.amenities?.length > 0 && <span>{room.amenities.join(" · ")}</span>}
                    <span><strong>{currency(room.priceInPaise)}</strong> / night</span>
                    <span>{room.numberOfNights} {room.numberOfNights === 1 ? "night" : "nights"} · {currency(room.totalAmountInPaise)} total</span>
                    {(room.isProvisional || room.isDemo) && <small>Development inventory</small>}
                  </label>)}</div>
                </fieldset>
                <div className="actions room-selection-summary">
                  {selected && <p role="status"><strong>Room {selected.roomNumber} · {currency(selected.totalAmountInPaise)}</strong> total for {selected.numberOfNights} {selected.numberOfNights === 1 ? "night" : "nights"} (including tax)</p>}
                  <button className="button dark" type="submit" disabled={!selected}>Continue to Checkout <ArrowRight size={17} /></button>
                </div>
              </form>}
            </div>
          </> : <p className="empty" role="status">No rooms available for your selected dates.</p>}
        </article>
      })}
    </div></>}
  </section>
}

function razorpayScript() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.onload = resolve
    script.onerror = () => { script.remove(); reject(new Error("The online checkout could not load.")) }
    document.head.append(script)
  })
}
export async function openRazorpay(booking, account) {
  const order = await api("/api/payments/create-order", { method: "POST", data: { bookingId: booking._id } })
  await razorpayScript()
  return new Promise((resolve, reject) => {
    let verifying = false
    let declined = false
    const checkout = new window.Razorpay({
      key: order.keyId, amount: order.amount, currency: order.currency, name: "The Grand Hotel Chaman", order_id: order.orderId,
      prefill: { name: account.fullName, contact: account.phone },
      theme: { color: "#76521C" },
      modal: { ondismiss: () => {
        if (verifying) return
        if (declined) reject(new Error("Payment did not succeed. Open the booking to check its status and retry."))
        else resolve(null)
      } },
      handler: async response => {
        if (verifying) return
        verifying = true
        try {
          resolve(await api("/api/payments/verify", { method: "POST", data: {
            bookingId: booking._id, orderId: response.razorpay_order_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature
          } }))
        } catch (error) { reject(error) }
      }
    })
    checkout.on("payment.failed", () => { declined = true })
    checkout.open()
  })
}

export function Checkout({ selection }) {
  const { roomId, roomNumber, roomType, ...dates } = selection
  const path = "/checkout?" + searchParams(selection)
  const router = useRouter()
  const account = useResource("/api/auth/guest/me")
  const settings = useResource("/api/settings")
  const availability = useResource(dates.checkInDate && dates.checkOutDate && roomId && roomType ? "/api/rooms/availability?" + searchParams({ ...dates, roomType }) : null)
  const item = availability.value?.find(room => room._id === roomId && (!roomNumber || room.roomNumber === roomNumber))
  const category = ROOM_CATEGORIES.find(entry => entry.type === roomType)
  const action = useAction()
  const [method, setMethod] = useState("PAY_AT_COUNTER")
  const [booking, setBooking] = useState(null)
  const attempt = useRef(null)
  function checkout(event) {
    event.preventDefault()
    action.run(async () => {
      const storageKey = "hotel-checkout-v2:" + account.value._id + ":" + path
      let body = attempt.current?.key === storageKey ? attempt.current.body : null
      try { body ||= JSON.parse(sessionStorage.getItem(storageKey)) } catch {}
      if (!body) {
        if (!item) throw new Error("No previous checkout attempt was found for this stay.")
        body = { ...dates, roomId, roomType, roomNumber: item.roomNumber, expectedTotalAmountInPaise: item.totalAmountInPaise,
          paymentMethod: method, idempotencyKey: crypto.randomUUID() }
        attempt.current = { key: storageKey, body }
        try { sessionStorage.setItem(storageKey, JSON.stringify(body)) } catch {}
      }
      function clearAttempt() {
        attempt.current = null
        try { sessionStorage.removeItem(storageKey) } catch {}
      }
      let created
      try {
        created = await api("/api/bookings", { method: "POST", data: body })
      } catch (error) {
        if (["ROOM_UNAVAILABLE", "PRICE_CHANGED", "HOLD_EXPIRED", "ROOM_ALLOCATION_LOST"].includes(error.code)) {
          clearAttempt()
          availability.reload()
        }
        if (error instanceof TypeError) throw new Error("The booking response did not arrive. Try again to recover the same request.")
        throw error
      }
      setBooking(created)
      if (body.paymentMethod === "RAZORPAY" && created.bookingStatus === "PENDING_PAYMENT") await openRazorpay(created, account.value)
      clearAttempt()
      router.replace("/booking/" + created._id)
    })
  }
  if (account.error?.status === 401) return <div className="panel"><h2>Sign in to book</h2><p>Your room selection will be ready when you return.</p><div className="form-nav">
    <Link className="button dark" href={guestLogin(path)}>Guest Login</Link><Link className="button outline" href={"/register?next=" + encodeURIComponent(path)}>Register</Link></div></div>
  if (account.loading || availability.loading || settings.loading) return <div className="skeleton" role="status" aria-label="Loading checkout" />
  if (account.error || availability.error || settings.error) return <FormFeedback error={account.error || availability.error || settings.error} />
  if (!item) return <div className="panel"><h2>{roomId ? "Room unavailable" : "Select a room"}</h2><p>Select an available room number for your stay.</p><div className="form-nav">
    <Link className="button dark" href={"/booking?" + searchParams({ ...dates, roomType })}>Search Rooms</Link><Link className="button outline" href="/profile">My Bookings</Link></div>
    {roomId && <button type="button" className="button outline" disabled={action.pending} onClick={checkout}>Recover previous checkout</button>}
    {booking && <Link className="button outline" href={"/booking/" + booking._id}>View Booking</Link>}
    <FormFeedback error={action.error} />
  </div>
  return <div className="checkout-grid">
    <div className="panel"><h2>Payment method</h2><p>{account.value.fullName} · {account.value.phone}</p>
      <form className="stack-form" method="post" onSubmit={checkout} aria-busy={action.pending}>
        <fieldset className="payment-options">
          <legend className="sr-only">Choose a payment method</legend>
          <label className="payment-choice payment-option"><input type="radio" name="method" value="PAY_AT_COUNTER" checked={method === "PAY_AT_COUNTER"} onChange={() => setMethod("PAY_AT_COUNTER")} /><Hotel size={19} aria-hidden="true" /><span>Pay at Counter <small>Pay the amount due at the hotel.</small></span></label>
          <label className="payment-choice payment-option"><input type="radio" name="method" value="RAZORPAY" disabled={!settings.value.onlinePaymentsAvailable} checked={method === "RAZORPAY"} onChange={() => setMethod("RAZORPAY")} /><CreditCard size={19} aria-hidden="true" /><span>Razorpay <small>{settings.value.onlinePaymentsAvailable ? "Payment options appear in Razorpay Checkout." : "Online payments are currently unavailable."}</small></span></label>
        </fieldset>
        <p className="field-help">{TIMING_NOTICE} All timings are in IST.</p>
        <p className="field-help"><Link href="/policies" className="text-link">View booking and cancellation policies</Link></p>
        <FormFeedback error={action.error} />
        {booking ? <Link className="button dark" href={"/booking/" + booking._id}>View Booking</Link> : <button type="submit" className="button dark" disabled={action.pending} aria-busy={action.pending}>{action.pending ? "Preparing booking…" : method === "RAZORPAY" ? "Continue to Payment" : "Confirm Booking"}</button>}
      </form>
    </div>
    <aside className="panel checkout-summary"><h2>Stay summary</h2>
    <div className={"photo" + (!item.images?.[0] || item.images[0].endsWith("/unavailable.svg") ? " photo-placeholder" : "")}><HotelImage src={item.images?.[0] || "/images/rooms/unavailable.svg"} alt={item.images?.[0] && !item.images[0].endsWith("/unavailable.svg") ? item.title : "Room photograph unavailable"} fill sizes="(max-width: 760px) 100vw, 420px" /></div>
    <Definition rows={[
      ["Room number", item.roomNumber], ["Room category", category?.title], ["Room", item.title], ["Check-in", arrivalLabel(shortDate(dates.checkInDate))], ["Check-out", departureLabel(shortDate(dates.checkOutDate))],
      ["Guests", dates.numberOfGuests], ["Nights", item.numberOfNights], ["Nightly rate", currency(item.priceInPaise)],
      ["Tax", currency(item.taxInPaise)], ["Total", currency(item.totalAmountInPaise)]
    ]} />
      <Link className="text-link" href={"/booking?" + searchParams({ ...dates, roomType })}>Change room selection</Link>
      {(item.isProvisional || item.isDemo) && <p><strong>Provisional development inventory</strong></p>}
    </aside>
  </div>
}

export function BookingRecord({ booking, controls = true }) {
  return <article className="record">
    <div className="toolbar"><h3>{booking.roomPriceSnapshot.title}</h3><Status value={booking.bookingStatus} /></div>
    <p>Room {booking.roomPriceSnapshot.roomNumber} · {statusText(booking.roomPriceSnapshot.roomType || booking.requestedRoomType) || booking.roomPriceSnapshot.title}</p>
    <p>{booking.bookingReference} · {bookingArrival(shortDate(booking.checkInDate), booking.stayPolicy)} – {bookingDeparture(shortDate(booking.checkOutDate), booking.stayPolicy)}</p>
    <p>{currency(booking.totalAmountInPaise)} · {statusText(booking.paymentMethod)} <Status value={booking.paymentStatus} /></p>
    {controls && <div className="actions"><Link className="text-link" href={"/booking/" + booking._id}>View Booking <ArrowRight size={16} /></Link></div>}
  </article>
}
export function BookingDetails({ id }) {
  const booking = useResource("/api/bookings/" + encodeURIComponent(id))
  const account = useResource("/api/auth/guest/me")
  const settings = useResource("/api/settings")
  const action = useAction()
  const [cancel, setCancel] = useState(false)
  if (booking.error?.status === 401) return <Link className="button dark" href={guestLogin("/booking/" + id)}>Guest Login</Link>
  if (booking.error) return <FormFeedback error={booking.error} />
  if (!booking.value) return <div className="skeleton" role="status" aria-label="Loading booking" />
  const record = booking.value
  const receiptPath = "/booking/" + id + "/receipt"
  const cancelled = settings.value?.allowGuestCancellation && ["PENDING_PAYMENT", "CONFIRMED"].includes(record.bookingStatus)
  return <div className="checkout-grid"><div className="panel">
    <h2>{record.bookingReference}</h2><div className="record-list"><BookingRecord booking={record} controls={false} /></div>
    <Definition rows={[
      ["Guest", record.guestName], ["Check-in", bookingArrival(shortDate(record.checkInDate), record.stayPolicy)], ["Check-out", bookingDeparture(shortDate(record.checkOutDate), record.stayPolicy)],
      ["Room number", record.roomPriceSnapshot.roomNumber],
      ["Room category", statusText(record.roomPriceSnapshot.roomType || record.requestedRoomType) || record.roomPriceSnapshot.title],
      ["Guests", record.numberOfGuests], ["Nights", record.numberOfNights], ["Nightly rate", currency(record.roomPriceSnapshot.priceInPaise)],
      ["Tax", currency(record.taxInPaise)], ["Total", currency(record.totalAmountInPaise)]
    ]} />
    {record.cancellationReason && <p>Cancellation reason · {record.cancellationReason}</p>}
    <FormFeedback error={action.error} />
    <div className="actions">
      {record.bookingStatus === "PENDING_PAYMENT" && settings.value?.onlinePaymentsAvailable && account.value && <button className="button dark" disabled={action.pending} onClick={() => action.run(async () => {
        await openRazorpay(record, account.value)
        booking.reload()
      })}><CreditCard size={17} /> {action.pending ? "Processing payment…" : "Continue Payment"}</button>}
      {cancelled && <button className="button destructive" onClick={() => setCancel(!cancel)} aria-expanded={cancel}>Cancel Booking</button>}
    </div>
    {cancel && cancelled && <form className="stack-form" method="post" onSubmit={event => {
      event.preventDefault()
      const data = formValues(event)
      action.run(async () => {
        await api("/api/bookings/" + id + "/cancel", { method: "POST", data })
        setCancel(false)
        booking.reload()
      })
    }}><label>Reason for cancellation<textarea name="reason" minLength={2} maxLength={500} required /></label>
      <button className="button destructive" disabled={action.pending} aria-busy={action.pending}>Confirm Cancellation</button></form>}
  </div><aside className="panel"><h2>Booking document</h2><div className="form-nav">
    <Link className="button outline" href={receiptPath}>View Printable Document</Link>
    <a className="button dark" href={"/api/bookings/" + id + "/receipt?format=pdf"} download><Download size={17} /> Download PDF</a>
    <Link className="text-link" href="/profile">My Bookings</Link>
  </div></aside></div>
}
export function PrintableReceipt({ id, admin = false }) {
  const path = (admin ? "/api/admin/bookings/" : "/api/bookings/") + encodeURIComponent(id) + "/receipt"
  const receipt = useResource(path)
  if (receipt.error?.status === 401) return <Link className="button dark" href={admin ? "/admin/login" : guestLogin("/booking/" + id + "/receipt")}>Sign In</Link>
  if (receipt.error) return <FormFeedback error={receipt.error} />
  if (!receipt.value) return <div className="skeleton" role="status" aria-label="Loading document" />
  const { hotelName, title, rows } = receipt.value
  return <article className="panel print-sheet">
    <div className="receipt-logo"><HotelImage src="/images/logo/crest.jpeg" alt="" width={52} height={52} /><strong>{hotelName}</strong></div>
    <h1>{title}</h1><Definition rows={rows} />
    <div className="actions no-print"><button className="button dark" onClick={() => window.print()}><Printer size={17} /> Print</button>
      <a className="button outline" href={path + "?format=pdf"} download><Download size={17} /> Download PDF</a>
      <Link className="text-link" href={admin ? "/admin/bookings" : "/"}>{admin ? "Back to bookings" : "Back to homepage"}</Link></div>
  </article>
}

