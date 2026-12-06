import { AuthForm } from "@/components/auth-forms"
export const metadata = { title: "Guest Login" }
export default async function Page({ searchParams }) { const { next } = await searchParams;
return <div className="narrow section"><AuthForm next={next} /></div>
}
