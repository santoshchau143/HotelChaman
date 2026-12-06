export const HOTEL_NAME = "The Grand Hotel Chaman"
export const HOTEL_ADDRESS = "Beside L.N. TVS, near Toll Plaza (NH 27), Madawa Nagar, Basti"
export const HOTEL_PHONE = "+917800622260"
export const SITE_LINKS = [["/", "Home"], ["/about", "About"], ["/rooms", "Rooms"], ["/services", "Services"], ["/gallery", "Gallery"], ["/contact", "Contact"]]
export const ROOM_CATEGORIES = [
  { type: "AC", title: "AC Room", slug: "ac", priceInPaise: 59900, image: "/images/rooms/ac.jpeg", description: "An air-conditioned room for your stay at The Grand Hotel Chaman." },
  { type: "NON_AC", title: "Non-AC Room", slug: "non-ac", priceInPaise: 49900, image: "/images/rooms/unavailable.svg", description: "A room without air conditioning for your stay at The Grand Hotel Chaman." }
]
export const SERVICES = [
  ["restaurant", "Restaurant", "Send an enquiry for dining or a group meal.", "unavailable.svg"],
  ["birthday-party", "Birthday Party", "Tell us your preferred date and how many people are joining the celebration.", "unavailable.svg"],
  ["engagement", "Engagement", "Share your engagement date and guest count with the hotel.", "unavailable.svg"],
  ["conference-hall", "Conference Hall", "Ask about availability for a meeting or a conference.", "hall.jpeg"],
  ["reception", "Reception", "Send your reception date and guest count to start planning.", "hall.jpeg"],
  ["marriage-party", "Marriage Party", "Talk to the hotel about dates for your wedding celebration.", "outdoor-event.jpeg"]
].map(([slug, name, description, file], displayOrder) => ({ slug, name, description, images: ["/images/services/" + file], displayOrder }))
export const GALLERY = [
  ["/images/gallery/exterior.jpeg", "Outdoor event setup at the hotel"],
  ["/images/gallery/hall.jpeg", "The hotel's event hall"],
  ["/images/gallery/room.jpeg", "An air-conditioned guest room"],
  ["/images/gallery/bed.jpeg", "Guest room bed and framed artwork"]
]
export const currency = paise => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100)

