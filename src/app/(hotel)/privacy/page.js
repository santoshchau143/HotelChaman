import { PageIntro } from "@/components/site"
import { publicSettings } from "@/lib/public-content"
export const metadata = { title: "Privacy Policy" }
export default async function Privacy() {
  const settings = await publicSettings()
  return <><PageIntro title="Privacy policy" /><article className="shell section reading">
    {settings.privacyPolicy ? <p className="preserve-lines">{settings.privacyPolicy}</p> : <>
      <h2>Information used by this website</h2><p>The site uses your name, mobile number and booking or enquiry details to manage your account, stay and communications with the hotel.</p>
      <h2>Verification and online payments</h2><p>Verification messages are delivered through configured SMS or email providers. Online checkout uses Razorpay when available.</p>
      <h2>Privacy enquiries</h2><p>Use the hotel contact page to ask about your data and privacy.</p>
    </>}
  </article></>
}

