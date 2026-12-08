"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, UserRound, X } from "lucide-react"
import { useRef, useState } from "react"
import { SITE_LINKS } from "@/config/hotel"
import { useGuestSession } from "./guest-session"
import { HotelImage } from "./hotel-image"

export function Avatar({ name }) {
  const initials = name?.trim().split(/\s+/u).filter(Boolean).slice(0, 2)
    .map(part => Array.from(part)[0]).join("").toUpperCase()
  return <span className="guest-avatar" aria-hidden="true">{initials || <UserRound size={18} />}</span>
}

export function Brand({ name, onClick }) {
  return <Link className="brand" href="/" onClick={onClick}>
    <HotelImage src="/images/logo/crest.jpeg" width={45} height={45} alt="" />
    <span>{name}<small>BASTI · UTTAR PRADESH</small></span>
  </Link>
}

export function SiteNav({ name }) {
  const pathname = usePathname()
  const { guest } = useGuestSession()
  const [menu, setMenu] = useState(false)
  const toggle = useRef(null)
  const close = () => setMenu(false)

  function closeOnEscape(event) {
    if (!menu || event.key !== "Escape") return
    close()
    toggle.current?.focus()
  }

  return <header className="site-header" onKeyDown={closeOnEscape}>
    <div className="shell nav-inner">
      <Brand name={name} onClick={close} />
      <button ref={toggle} className="icon-button menu-toggle" type="button" aria-controls="site-menu" aria-expanded={menu} aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(open => !open)}>{menu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
      <nav id="site-menu" aria-label="Main navigation" className={menu ? "site-nav open" : "site-nav"}>
        {SITE_LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={pathname === href ? "page" : href !== "/" && pathname.startsWith(href + "/") ? "location" : undefined} onClick={close}>{label}</Link>)}
        {guest === null && <div className="nav-login">
          <Link className="guest-link" href="/login" onClick={close}><UserRound size={16} aria-hidden="true" /> Guest Login</Link>
          <Link className="admin-link" href="/admin/login" onClick={close}>Admin Login</Link>
        </div>}
      </nav>
      <div className="nav-actions">
        <Link className="button gold nav-book" href="/booking" onClick={close}>Book Now</Link>
        {guest && <Link className="profile-control" href="/profile" aria-label="View your profile" aria-current={pathname === "/profile" ? "page" : undefined} onClick={close}>
          <Menu size={15} aria-hidden="true" /><Avatar name={guest.fullName} />
        </Link>}
      </div>
    </div>
  </header>
}
