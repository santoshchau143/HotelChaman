import { Availability } from "@/components/booking-client"
import { PageIntro } from "@/components/site"
import { selectionFrom } from "@/lib/selection"
export const metadata = { title: "Book your stay" }
export default async function Page({ searchParams }) { const selection = selectionFrom(await searchParams, false);
return <><PageIntro title="Book your stay" text="Choose your travel dates and guest count to check availability." /><div className="shell section"><Availability selection={selection} /></div></>
}
