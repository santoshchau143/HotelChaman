import { AuthForm } from "@/components/auth-forms"
export const metadata = { title: "Guest Registration" }
export default async function Page({ searchParams }) { const { next } = await searchParams;
return <div className="narrow section"><AuthForm register next={next} /></div>
}
