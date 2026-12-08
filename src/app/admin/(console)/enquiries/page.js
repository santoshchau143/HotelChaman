import { Management } from "@/components/admin-console"

export default async function Page({ searchParams }) {
  const { id } = await searchParams
  const selection = typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? { id } : {}
  return <Management entity="enquiries" selection={selection} />
}
