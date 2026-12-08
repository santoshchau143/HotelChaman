import { activeServices } from "@/lib/public-content"
import { PageIntro } from "@/components/site"
import { ServiceCart } from "@/components/service-cart"

export const metadata = { title: "Service Cart" }
export default async function Page() {
  const catalogue = await activeServices()
  const services = catalogue?.map(({ slug, name, images, priceInPaise }) => ({ slug, name, images, priceInPaise })) ?? null
  return <><PageIntro title="Service Cart" /><section className="shell section reading"><ServiceCart services={services} /></section></>
}
