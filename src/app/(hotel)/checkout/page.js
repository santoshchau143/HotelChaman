import { Checkout } from "@/components/booking-client"
import { PageIntro } from "@/components/site"
import { selectionFrom } from "@/lib/selection"
export const metadata = { title: "Review your stay" }
export default async function Page({ searchParams }) { const selection = selectionFrom(await searchParams, true);
return <><PageIntro title="Review your stay" text="Confirm your selection and payment method." /><div className="shell section"><Checkout selection={selection} /></div></>
}
