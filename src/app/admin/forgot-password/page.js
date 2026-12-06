import { RecoveryForm } from "@/components/auth-forms"
export const metadata = { title: "Admin Password Recovery" }
export default function Page() {
  return <main id="main" className="admin-auth"><div className="narrow"><RecoveryForm type="admin" /></div></main>
}
