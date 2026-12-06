import { Management } from "@/components/admin-console"
export default async function Page({ searchParams }) {
  const { guestId, roomId } = await searchParams
  const selection = Object.fromEntries(Object.entries({ guestId, roomId }).filter(([, value]) => typeof value === "string"))
  return <Management entity="bookings" selection={selection} />
}
