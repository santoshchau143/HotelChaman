"use client"
import { bookingArrival, bookingDeparture } from "@/config/hotel-policy"
import Link from "next/link"
import { Download } from "lucide-react"
import { useEffect, useState } from "react"
import { currency } from "@/config/hotel"
import { guestReturnPath } from "@/lib/guest-navigation"
import { ChangePassword, FormFeedback, Logout } from "./auth-forms"
import { Definition, Pagination, shortDate, Status } from "./booking-client"
import { api, formValues, statusText } from "./client-api"
import { useAction, useResource } from "./client-hooks"
import { useGuestSession } from "./guest-session"
import { Avatar } from "./site-nav"

const profilePath = "/api/auth/guest/profile"
const overview = [
  ["Total bookings", "total"], ["Upcoming stays", "upcoming"], ["Completed stays", "completed"],
  ["Cancelled bookings", "cancelled"], ["Pending payments", "pendingPayments"]
]

function DocumentLink({ booking, type, children }) {
  return <a className="button outline" download
    href={"/api/bookings/" + booking._id + "/receipt?format=pdf&document=" + type}>
    <Download size={16} aria-hidden="true" /> {children}
  </a>
}

function Bookings({ items }) {
  if (!items.length) return <div className="stack"><p>You have no bookings yet.</p><Link className="button dark" href="/booking">Book Now</Link></div>
  return <div className="record-list">{items.map(booking => <article className="record stack" key={booking._id}>
    <h3>{booking.bookingReference}</h3>
    <Definition rows={[
      ["Room number", booking.roomPriceSnapshot.roomNumber],
      ["Room category", statusText(booking.roomPriceSnapshot.roomType || booking.requestedRoomType) || booking.roomPriceSnapshot.title],
      ["Check-in", bookingArrival(shortDate(booking.checkInDate), booking.stayPolicy)], ["Check-out", bookingDeparture(shortDate(booking.checkOutDate), booking.stayPolicy)],
      ["Nights", booking.numberOfNights], ["Guests", booking.numberOfGuests],
      ["Total", currency(booking.totalAmountInPaise)],
      ["Booking status", <Status key="booking-status" value={booking.bookingStatus} />],
      ["Payment status", <Status key="payment-status" value={booking.payment.status} />]
    ]} />
    <div className="actions">
      <Link href={"/booking/" + booking._id} className="button outline">View Details</Link>
      {booking.hasConfirmation && <DocumentLink booking={booking} type="confirmation">Download Booking Confirmation</DocumentLink>}
      {booking.payment.hasReceipt && <DocumentLink booking={booking} type="receipt">Download Receipt</DocumentLink>}
    </div>
  </article>)}</div>
}

function Payments({ items }) {
  if (!items.length) return <p>You have no payment history yet.</p>
  return <div className="record-list">{items.map(booking => {
    const { payment } = booking
    const channel = { upi: "Razorpay UPI", netbanking: "Razorpay NetBanking" }[payment.channel]
    return <article className="record stack" key={booking._id}>
      <h3>{booking.bookingReference}</h3>
      <Definition rows={[
        ["Method", channel || statusText(payment.method)], ["Total", currency(booking.totalAmountInPaise)],
        ["Paid", currency(payment.paid)], ["Outstanding", currency(payment.outstanding)],
        ["Payment status", <Status key="payment-status" value={payment.status} />],
        ...(payment.date ? [["Payment date", shortDate(payment.date)]] : [])
      ]} />
      {payment.hasReceipt && <div className="actions"><DocumentLink booking={booking} type="receipt">Download Receipt</DocumentLink></div>}
    </article>
  })}</div>
}

function Enquiries({ items }) {
  if (!items.length) return <p>You have no service enquiries yet.</p>
  return <div className="record-list">{items.map(enquiry => <article className="record stack" key={enquiry.reference}>
    <h3>{enquiry.serviceName || "Hotel service"}</h3>
    <Definition rows={[
      ["Enquiry reference", enquiry.reference], ["Enquiry date", shortDate(enquiry.date)],
      ...(enquiry.eventDate ? [["Event date", shortDate(enquiry.eventDate)]] : []),
      ...(enquiry.eventTime ? [["Event time", enquiry.eventTime + " IST"]] : []),
      ...(enquiry.numberOfGuests ? [["Guests", enquiry.numberOfGuests]] : []),
      ["Status", <Status key="enquiry-status" value={enquiry.status} />]
    ]} />
  </article>)}</div>
}

function PersonalInformation({ account, update, onExpired }) {
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const action = useAction()
  function submit(event) {
    event.preventDefault()
    const data = formValues(event)
    action.run(async () => {
      try {
        update(await api(profilePath, { method: "PATCH", data }))
        setEditing(false)
        setSaved(true)
      } catch (error) {
        if (error.status === 401) onExpired()
        throw error
      }
    })
  }

  return <section id="personal-information" className="panel stack">
    <h2>Personal information</h2>
    <Definition rows={[["Full name", account.fullName], ["Registered mobile number", account.phone]]} />
    {editing ? <form className="stack-form" method="post" onSubmit={submit}>
      <label>Full name<input name="fullName" autoComplete="name" defaultValue={account.fullName} minLength={2} maxLength={100} required /></label>
      <FormFeedback error={action.error} />
      <div className="actions">
        <button className="button dark" type="submit" disabled={action.pending}>{action.pending ? "Saving…" : "Save Changes"}</button>
        <button className="button outline" type="button" disabled={action.pending} onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form> : <div><button className="button outline" type="button" onClick={() => { setSaved(false); setEditing(true) }}>Edit Profile</button></div>}
    <FormFeedback message={saved ? "Profile updated." : ""} />
  </section>
}

export function GuestProfile({ next }) {
  const { guest, expired, update, refresh } = useGuestSession()
  const [bookingPage, setBookingPage] = useState(1)
  const [enquiryPage, setEnquiryPage] = useState(1)
  const result = useResource(guest === null ? null : profilePath + "?bookings=" + bookingPage + "&enquiries=" + enquiryPage, guest?._id)
  const { value, error } = result
  const unauthorized = error?.status === 401
  const sessionExpired = expired || error?.code === "SESSION_EXPIRED" || (unauthorized && Boolean(guest))

  useEffect(() => {
    if (unauthorized) update(null, sessionExpired)
  }, [unauthorized, sessionExpired, update])

  useEffect(() => {
    if (!value || bookingPage !== 1 || enquiryPage !== 1) return
    const section = window.location.hash
    if (["#bookings", "#enquiries", "#personal-information"].includes(section)) {
      document.getElementById(section.slice(1))?.scrollIntoView()
    }
  }, [value, bookingPage, enquiryPage])

  if (guest === null || unauthorized) {
    return <section className="panel stack">
      <h2>{sessionExpired ? "Your session has expired" : "Sign in to view your profile"}</h2>
      <p>{sessionExpired ? "Sign in again to access your account." : "Sign in to see your stays, payments and service enquiries."}</p>
      <div><Link className="button dark" href="/login?next=%2Fprofile">Guest Login</Link></div>
    </section>
  }
  if (error) return <section className="panel stack">
    <h2>We couldn’t load your profile</h2>
    <FormFeedback error={error} />
    <div><button className="button outline" type="button" onClick={() => { result.reload(); refresh() }}>Retry</button></div>
  </section>
  if (!value || (guest && guest._id !== value.account._id)) {
    return <div className="stack" role="status"><p>Loading your profile…</p><div className="skeleton" aria-hidden="true" /></div>
  }

  const { summary, bookings, enquiries } = value
  const account = guest || value.account
  const continuation = guestReturnPath(next)
  const onExpired = () => update(null, true)
  return <div className="profile-layout">
    <section className="panel profile-welcome">
      <Avatar name={account.fullName} />
      <div><h2>{account.fullName}</h2><p>Welcome to your guest account.</p><p>{account.phone}</p>
        {account.createdAt && <p>Member since {shortDate(account.createdAt)}</p>}
        {account.isActive && <p>Account status · Active</p>}
        {continuation !== "/" && !continuation.startsWith("/profile") &&
          <Link className="text-link" href={continuation}>Continue Booking</Link>}
      </div>
    </section>
    <PersonalInformation account={account} update={update} onExpired={onExpired} />
    <section className="panel stack">
      <h2>Booking overview</h2>
      <dl className="profile-stats">{overview.map(([label, key]) => <div key={key}><dt>{label}</dt><dd>{summary[key]}</dd></div>)}</dl>
    </section>
    <section className="panel stack" id="bookings">
      <h2>My bookings</h2>
      <Bookings items={bookings.items} />
      <Pagination {...bookings} onPage={setBookingPage} />
    </section>
    <section className="panel stack" id="payments">
      <h2>Payments and receipts</h2>
      <Payments items={bookings.items} />
      <Pagination {...bookings} onPage={setBookingPage} />
    </section>
    <section className="panel stack" id="enquiries">
      <h2>My enquiries</h2>
      <Enquiries items={enquiries.items} />
      <Pagination {...enquiries} onPage={setEnquiryPage} />
    </section>
    <section className="panel stack">
      <h2>Account settings</h2>
      <a className="text-link" href="#personal-information">Edit Profile</a>
      <details><summary>Change password</summary><ChangePassword onExpired={onExpired} /></details>
      <Link className="text-link" href="/forgot-password">Forgot Password?</Link>
    </section>
    <section className="panel stack">
      <h2>Sign out</h2>
      <Logout />
    </section>
  </div>
}
