import { GuestSessionProvider } from "@/components/guest-session"
import { Footer } from "@/components/site"
import { SiteNav } from "@/components/site-nav"
import { publicSettings } from "@/lib/public-content"

export const dynamic = "force-dynamic"
export default async function HotelLayout({ children }) {
  const settings = await publicSettings()
  return <GuestSessionProvider>
    <SiteNav name={settings.hotelName} /><main id="main">{children}</main><Footer settings={settings} />
  </GuestSessionProvider>
}
