import { PrintableReceipt } from "@/components/booking-client"

export const metadata = { title: "Administrator Booking Document" }

export default async function Page({ params }) {
  const { id } = await params
  return <div className="reading print-sheet"><PrintableReceipt id={id} admin /></div>
}
