"use client"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, CreditCard, Download, Printer } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useRef } from "react"
import { currency, ROOM_CATEGORIES } from "@/config/hotel"
import { api, formValues, statusText } from "./client-api"
import { ChangePassword, FormFeedback, Logout, RecoveryForm, safeNext } from "./auth-forms"
import { useAction, useResource } from "./client-hooks"
import { StayForm } from "./stay-form"

const shortDate = value => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value)) : ""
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
  const request = useResource(selection.checkInDate && selection.checkOutDate ? "/api/rooms/availability?" + query : null)
  const groups = ROOM_CATEGORIES.filter(category => !selection.roomType || category.type === selection.roomType).map(category => ({
    ...category, rooms: (request.value || []).filter(room => room.roomType === category.type)
  }))
  return <>
    <StayForm key={query} selection={selection} />
    <section className="booking-results" aria-label="Availability results">
      {request.loading && <div className="skeleton" role="status" aria-label="Searching availability" />}
      <FormFeedback error={request.error} />
      {request.value?.length === 0 && <p className="empty" role="status">No rooms match these dates and guest count. Try different dates or a different category.</p>}
      {request.value && <><h2>Available rooms</h2><div className="record-list">
        {groups.map(category => {
          const cheapest = category.rooms[0]
          const amount = category.rooms.length
          return <article className="record" key={category.type}>
          <div className="available-room">
          <div className="photo"><Image src={cheapest?.images[0] || category.image} alt={category.title} fill sizes="(max-width: 620px) 100vw, 220px" /></div>
          <div>
          <div className="toolbar"><h3>{category.title}</h3>{cheapest && <span className="rate">From <strong>{currency(cheapest.priceInPaise)}</strong> / night</span>}</div>
          <p role="status">{amount} {amount === 1 ? "room" : "rooms"} available for your dates</p>
          {cheapest && <>
            <p>{currency(cheapest.totalAmountInPaise)} for {cheapest.numberOfNights} {cheapest.numberOfNights === 1 ? "night" : "nights"}</p>
            {category.rooms.some(room => room.isProvisional || room.isDemo) && <p><strong>Includes provisional development inventory</strong></p>}
            <div className="actions"><Link className="button dark" href={"/checkout?" + searchParams({ ...selection, roomType: category.type })}>Select Room <ArrowRight size={17} /></Link></div>
          </>}
          </div>
          </div>
        </article>
        })}
      </div></>}
    </section>
  </>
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
  const { roomId, roomType, ...dates } = selection
  const path = "/checkout?" + searchParams(selection)
  const router = useRouter()
  const account = useResource("/api/auth/guest/me")
  const settings = useResource("/api/settings")
  const availability = useResource(dates.checkInDate && dates.checkOutDate && (roomId || roomType) ? "/api/rooms/availability?" + searchParams({ ...dates, roomType }) : null)
  const item = roomId ? availability.value?.find(room => room._id === roomId) : availability.value?.[0]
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
        const target = roomId ? { roomId } : { roomType, maxTotalAmountInPaise: item.totalAmountInPaise }
        body = { ...dates, ...target, paymentMethod: method, idempotencyKey: crypto.randomUUID() }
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
        if (["CATEGORY_UNAVAILABLE", "PRICE_CHANGED", "HOLD_EXPIRED", "ROOM_ALLOCATION_LOST"].includes(error.code)) {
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
  if (!account.value?.phoneVerifiedAt) return <div className="panel">
    <h2>Verify your mobile number</h2><p>Verify your mobile number to confirm a booking.</p>
    <Link className="button dark" href={"/profile?next=" + encodeURIComponent(path)}>Verify Mobile</Link>
  </div>
  if (!item) return <div className="panel"><h2>Room unavailable</h2><p>Check your bookings if you recently reserved this stay, or search for a different room.</p><div className="form-nav">
    <Link className="button dark" href={"/booking?" + searchParams({ ...dates, roomType })}>Search Rooms</Link><Link className="button outline" href="/profile">My Bookings</Link></div>
    <button type="button" className="button outline" disabled={action.pending} onClick={checkout}>Recover previous checkout</button>
    {booking && <Link className="button outline" href={"/booking/" + booking._id}>View Booking</Link>}
    <FormFeedback error={action.error} />
  </div>
  return <div className="checkout-grid">
    <div className="panel"><h2>Payment method</h2><p>{account.value.fullName} · {account.value.phone}</p>
      <form className="stack-form" method="post" onSubmit={checkout}>
        <label className="payment-choice"><input type="radio" name="method" value="PAY_AT_COUNTER" checked={method === "PAY_AT_COUNTER"} onChange={() => setMethod("PAY_AT_COUNTER")} /><span>Pay at Counter <small>Pay the amount due at the hotel.</small></span></label>
        <label className="payment-choice"><input type="radio" name="method" value="RAZORPAY" disabled={!settings.value.onlinePaymentsAvailable} checked={method === "RAZORPAY"} onChange={() => setMethod("RAZORPAY")} /><span>Razorpay <small>{settings.value.onlinePaymentsAvailable ? "Payment options appear in Razorpay Checkout." : "Online payments are currently unavailable."}</small></span></label>
        <p className="field-help"><Link href="/policies" className="text-link">View booking and cancellation policies</Link></p>
        <FormFeedback error={action.error} />
        {action.error?.code === "PHONE_REQUIRED" && <Link className="text-link" href="/profile">Verify your mobile number</Link>}
        {booking ? <Link className="button dark" href={"/booking/" + booking._id}>View Booking</Link> : <button type="submit" className="button dark" disabled={action.pending}>{action.pending ? "Preparing booking…" : method === "RAZORPAY" ? "Continue to Payment" : "Confirm Booking"}</button>}
      </form>
    </div>
    <aside className="panel"><h2>Stay summary</h2><Definition rows={[
      ["Room", roomId ? item.title : category?.title], ["Check-in", shortDate(dates.checkInDate)], ["Check-out", shortDate(dates.checkOutDate)],
      ["Guests", dates.numberOfGuests], ["Nights", item.numberOfNights], ["Nightly rate", currency(item.priceInPaise)],
      ["Tax", currency(item.taxInPaise)], ["Total", currency(item.totalAmountInPaise)]
    ]} />{!roomId && <p>A room in this category will be assigned when you book.</p>}
      {(item.isProvisional || item.isDemo) && <p><strong>Provisional development inventory</strong></p>}
    </aside>
  </div>
}

export function BookingRecord({ booking, controls = true }) {
  return <article className="record">
    <div className="toolbar"><h3>{booking.roomPriceSnapshot.title}</h3><Status value={booking.bookingStatus} /></div>
    <p>{booking.bookingReference} · {shortDate(booking.checkInDate)} – {shortDate(booking.checkOutDate)}</p>
    <p>{currency(booking.totalAmountInPaise)} · {statusText(booking.paymentMethod)} <Status value={booking.paymentStatus} /></p>
    {controls && <div className="actions"><Link className="text-link" href={"/booking/" + booking._id}>View Booking <ArrowRight size={16} /></Link></div>}
  </article>
}
export function GuestDashboard({ next }) {
  const [page, setPage] = useState(1)
  const account = useResource("/api/auth/guest/me")
  const list = useResource(account.value ? "/api/bookings?page=" + page : null)
  if (account.loading) return <div className="skeleton" role="status" aria-label="Loading your account" />
  if (account.error?.status === 401) return <Link className="button dark" href={guestLogin("/profile")}>Guest Login</Link>
  if (account.error) return <FormFeedback error={account.error} />
  if (!account.value) return null
  const items = list.value?.items || []
  const upcoming = item => ["CONFIRMED", "PENDING_PAYMENT", "CHECKED_IN"].includes(item.bookingStatus) && new Date(item.checkOutDate) > new Date()
  return <div className="dashboard-grid">
    <div className="panel"><div className="toolbar"><h2>My bookings</h2><Link className="button dark" href="/booking">Book a Stay</Link></div>
      {list.loading && <div className="skeleton" role="status" aria-label="Loading bookings" />}
      <FormFeedback error={list.error} />
      {list.value && items.length === 0 && <p className="empty">You have no bookings yet.</p>}
      {list.value && items.length > 0 && <div className="record-list">
        {items.some(upcoming) && <><h3>Upcoming stays</h3>{items.filter(upcoming).map(booking => <BookingRecord key={booking._id} booking={booking} />)}</>}
        {items.some(item => !upcoming(item)) && <><h3>Booking history</h3>{items.filter(item => !upcoming(item)).map(booking => <BookingRecord key={booking._id} booking={booking} />)}</>}
      </div>}
      {list.value && <Pagination {...list.value} onPage={setPage} />}
    </div>
    <aside className="panel stack"><h2>Profile</h2><Definition rows={[
      ["Name", account.value.fullName], ["Mobile", account.value.phone], ["Mobile verification", account.value.phoneVerifiedAt ? "Verified" : "Not verified"]
    ]} />
      {!account.value.phoneVerifiedAt && <RecoveryForm verification onVerified={account.reload} />}
      {account.value.phoneVerifiedAt && safeNext(next) !== "/profile" && <Link className="button dark" href={safeNext(next)}>Continue Booking</Link>}
      <details><summary>Change mobile number</summary><RecoveryForm verification change onVerified={account.reload} /></details>
      <details><summary>Change password</summary><ChangePassword /></details>
      <Logout />
    </aside>
  </div>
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
      ["Guest", record.guestName], ["Check-in", shortDate(record.checkInDate)], ["Check-out", shortDate(record.checkOutDate)],
      ["Assigned room", record.roomPriceSnapshot.roomNumber],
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
      {cancelled && <button className="button outline" onClick={() => setCancel(!cancel)} aria-expanded={cancel}>Cancel Booking</button>}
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
      <button className="button dark" disabled={action.pending}>Confirm Cancellation</button></form>}
  </div><aside className="panel"><h2>Booking document</h2><div className="form-nav">
    <Link className="button outline" href={receiptPath}>View Printable Document</Link>
    <a className="button dark" href={"/api/bookings/" + id + "/receipt?format=pdf"} download><Download size={17} /> Download PDF</a>
    <Link className="text-link" href="/profile">My Bookings</Link>
  </div></aside></div>
}
export function PrintableReceipt({ id }) {
  const receipt = useResource("/api/bookings/" + encodeURIComponent(id) + "/receipt")
  if (receipt.error?.status === 401) return <Link className="button dark" href={guestLogin("/booking/" + id + "/receipt")}>Sign In</Link>
  if (receipt.error) return <FormFeedback error={receipt.error} />
  if (!receipt.value) return <div className="skeleton" role="status" aria-label="Loading document" />
  const { hotelName, title, rows } = receipt.value
  return <article className="panel print-sheet">
    <div className="receipt-logo"><Image src="/images/logo/crest.jpeg" alt="" width={52} height={52} /><strong>{hotelName}</strong></div>
    <h1>{title}</h1><Definition rows={rows} />
    <div className="actions no-print"><button className="button dark" onClick={() => window.print()}><Printer size={17} /> Print</button>
      <a className="button outline" href={"/api/bookings/" + id + "/receipt?format=pdf"} download><Download size={17} /> Download PDF</a></div>
  </article>
}

