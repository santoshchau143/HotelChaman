import { PrintableReceipt } from "@/components/booking-client"
export const metadata = { title: "Booking Document" }
export default async function Page({ params }) { const { id } = await params;
return <div className="shell section reading print-sheet"><PrintableReceipt id={id} /></div>
}
