"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell, BedDouble, CalendarDays, CircleGauge, CreditCard, Settings2, UsersRound, MessagesSquare } from "lucide-react"
import { useEffect, useState } from "react"
import { api } from "./client-api"
import { Logout } from "./auth-forms"
import { Brand } from "./site-nav"

const modules = [
  ["dashboard", "Dashboard", CircleGauge], ["rooms", "Rooms", BedDouble], ["bookings", "Bookings", CalendarDays],
  ["guests", "Guests", UsersRound], ["services", "Services", BedDouble], ["payments", "Payments", CreditCard], ["enquiries", "Enquiries", MessagesSquare],
  ["notifications", "Notifications", Bell], ["settings", "Settings", Settings2]
]
function NotificationCount() {
  const [count, setCount] = useState(null)
  useEffect(() => {
    let timer
    let current
    let stopped = false
    const stopPolling = () => {
      stopped = true
      clearTimeout(timer)
      current?.abort()
    }
    const poll = async () => {
      clearTimeout(timer)
      if (stopped || current || document.hidden) return
      const request = new AbortController()
      current = request
      try {
        const data = await api("/api/admin/notifications?limit=1", { signal: request.signal })
        if (!request.signal.aborted) setCount(data.unread)
      } catch (error) {
        if (error.status === 401) stopPolling()
      } finally {
        current = null
        if (!stopped && !document.hidden) timer = setTimeout(poll, 45000)
      }
    }
    const update = () => {
      if (document.hidden) {
        current?.abort()
        clearTimeout(timer)
      } else poll()
    }
    poll()
    document.addEventListener("visibilitychange", update)
    window.addEventListener("chaman-logout", stopPolling)
    window.addEventListener("chaman-notifications-read", update)
    return () => {
      stopPolling()
      document.removeEventListener("visibilitychange", update)
      window.removeEventListener("chaman-logout", stopPolling)
      window.removeEventListener("chaman-notifications-read", update)
    }
  }, [])
  return <Link className="text-link notification-poll" href="/admin/notifications"><Bell size={17} /> {count === null ? "Notifications" : count + " unread"}</Link>
}
export function AdminShell({ children, fullName, name }) {
  const pathname = usePathname()
  return <div className="admin-layout">
    <aside className="admin-sidebar"><Brand name={name} /><nav aria-label="Admin navigation">
      {modules.map(([key, label, Icon]) => <Link key={key} href={"/admin/" + key} aria-current={pathname === "/admin/" + key ? "page" : undefined}><Icon size={17} /> {label}</Link>)}
    </nav></aside>
    <main className="admin-main" id="main"><header className="admin-top"><div><strong>Hotel Administration</strong><p>{fullName}</p></div>
      <div className="actions"><NotificationCount /><Logout type="admin" /></div></header>{children}</main>
  </div>
}
