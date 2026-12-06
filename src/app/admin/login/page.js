import { AuthForm } from "@/components/auth-forms"
export const metadata = { title: "Admin Login" }
export default function Page() {
  return <main id="main" className="admin-auth"><div className="narrow"><AuthForm type="admin" /></div></main>
}
