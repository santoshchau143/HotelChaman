import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { connectDB } from "@/lib/db"
import { HOTEL_NAME } from "@/config/hotel"
import { sessionAccount } from "@/services/auth"
import { AdminShell } from "@/components/admin-shell"
export const dynamic = "force-dynamic"
export default async function AdminLayout({ children }) {
  const cookieStore = await cookies()
  if (!cookieStore.has("chaman_admin")) redirect("/admin/login")
  let account
  try {
    await connectDB()
    account = await sessionAccount({ cookies: cookieStore }, "admin", false)
  } catch {
    return <main id="main" className="shell section"><h1>Admin service unavailable</h1><p>Try again when the database is available.</p></main>
  }
  if (!account) redirect("/admin/login")
  return <AdminShell name={HOTEL_NAME} fullName={account.fullName}>{children}</AdminShell>
}
