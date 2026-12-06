import { RecoveryForm } from "@/components/auth-forms"
export const metadata = { title: "Password Recovery" }
export default async function Page() { 
return <div className="narrow section"><RecoveryForm /></div>
}
