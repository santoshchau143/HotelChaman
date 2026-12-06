import "./globals.css"
import { HOTEL_NAME } from "@/config/hotel"

export const metadata = {
  title: { default: HOTEL_NAME + " | Hotel in Basti", template: "%s | " + HOTEL_NAME },
  description: "Explore rooms, dining and event enquiries at The Grand Hotel Chaman in Basti. Check room availability and book your stay."
}
export default function RootLayout({ children }) {
  return <html lang="en"><body><a className="skip" href="#main">Skip to content</a>{children}</body></html>
}

