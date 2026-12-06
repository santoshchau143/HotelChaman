"use client"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, UserRound, X } from "lucide-react"
import { useRef, useState } from "react"
import { SITE_LINKS } from "@/config/hotel"

export function Brand({ name, onClick }) {
  return <Link className="brand" href="/" onClick={onClick}>
    <Image src="/images/logo/crest.jpeg" width={45} height={45} alt="" />
    <span>{name}<small>BASTI · UTTAR PRADESH</small></span>
  </Link>
}
export function SiteNav({ name }) {
  const pathname = usePathname()
  const [menu, setMenu] = useState(false)
  const toggle = useRef(null)
  function closeOnEscape(event) {
    if (!menu || event.key !== "Escape") return
    setMenu(false)
    toggle.current?.focus()
  }
  return <header className="site-header" onKeyDown={closeOnEscape}>
    <div className="shell nav-inner">
      <Brand name={name} onClick={() => setMenu(false)} />
      <button ref={toggle} className="icon-button menu-toggle" type="button" aria-controls="site-menu" aria-expanded={menu} aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
      <nav id="site-menu" aria-label="Main navigation" className={menu ? "site-nav open" : "site-nav"}>
        {SITE_LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => setMenu(false)}>{label}</Link>)}
        <div className="nav-actions">
          <Link className="guest-link" href="/login" onClick={() => setMenu(false)}><UserRound size={16} /> Guest Login</Link>
          <Link className="mobile-admin" href="/admin/login" onClick={() => setMenu(false)}>Admin Login</Link>
          <Link className="button gold" href="/booking" onClick={() => setMenu(false)}>Book Now</Link>
        </div>
      </nav>
    </div>
  </header>
}

