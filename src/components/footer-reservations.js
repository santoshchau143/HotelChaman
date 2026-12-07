"use client"
import Link from "next/link"
import { useGuestSession } from "./guest-session"

export function FooterReservations() {
  const { guest } = useGuestSession()
  return <nav aria-label="Guest and hotel links">
    <h2>Reservations</h2>
    <Link href="/booking">Check Availability</Link>
    {guest && <Link href="/profile">My Profile</Link>}
    <Link href="/profile#bookings">My Bookings</Link>
    {guest && <Link href="/profile#enquiries">My Enquiries</Link>}
    {guest === null && <><Link href="/login">Guest Login</Link><Link href="/admin/login">Admin Login</Link></>}
  </nav>
}
