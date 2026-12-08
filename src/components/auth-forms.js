"use client"
import { Eye, EyeOff, LogOut } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useState } from "react"
import { api, formValues } from "./client-api"
import { guestReturnPath } from "@/lib/guest-navigation"
import { useGuestSession } from "./guest-session"
import { useAction } from "./client-hooks"

export function PasswordField({ name = "password", label = "Password", autoComplete = "current-password", strong = false }) {
  const [visible, setVisible] = useState(false)
  const hint = useId()
  return <label>{label}<span className="password-wrap">
    <input type={visible ? "text" : "password"} name={name} autoComplete={autoComplete} required minLength={strong ? 12 : undefined} maxLength={72} aria-describedby={strong ? hint : undefined} />
    <button type="button" className="icon-button" onClick={() => setVisible(!visible)} aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()} aria-pressed={visible}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
  </span>{strong && <span className="field-help" id={hint}>Use 12 or more characters, with uppercase, lowercase and a number.</span>}</label>
}
function PasswordPair() {
  return <><PasswordField strong autoComplete="new-password" /><PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" /></>
}
function matching(input) {
  if (input.password !== input.confirmPassword) throw new Error("Passwords must match.")
  return input
}
export function FormFeedback({ error, message }) {
  return <>{error && <div className="error" role="alert">{error.message || error}</div>}{message && <div className="success" role="status">{message}</div>}</>
}
export function AuthForm({ type = "guest", register = false, next }) {
  const router = useRouter()
  const action = useAction()
  const admin = type === "admin"
  const guestSession = useGuestSession()
  const target = admin ? "/admin/dashboard" : guestReturnPath(next)
  const continuation = !admin && target !== "/" ? "?next=" + encodeURIComponent(target) : ""
  function submit(event) {
    event.preventDefault()
    const values = formValues(event)
    action.run(async () => {
      const data = register ? matching(values) : values
      const account = await api("/api/auth/" + type + (register ? "/register" : "/login"), { method: "POST", data })
      if (!admin) guestSession?.update(account)
      router.replace(target)
      router.refresh()
    })
  }
  return <div className="panel">
    <h1>{register ? "Create an account" : admin ? "Admin Login" : "Guest Login"}</h1>
    <form className="stack-form" method="post" onSubmit={submit}>
      {register && <label>Full name<input name="fullName" autoComplete="name" minLength={2} maxLength={100} required /></label>}
      <label>{admin ? "Email or mobile number" : "Mobile number"}<input name={register ? "phone" : "identifier"} type={admin ? "text" : "tel"} autoComplete="username" minLength={admin ? 3 : 10} maxLength={admin ? 254 : 22} required /></label>
      {register ? <PasswordPair /> : <PasswordField />}
      {register && <><label className="payment-choice"><input type="checkbox" required />
        I accept the hotel policies.</label>
        <Link href="/policies" className="text-link">Read hotel policies</Link></>}
      <FormFeedback error={action.error} />
      <button className="button dark" type="submit" disabled={action.pending} aria-busy={action.pending}>{action.pending ? "Please wait…" : register ? "Register" : "Sign In"}</button>
    </form>
    <div className="form-nav">
      {!register && <Link className="text-link" href={admin ? "/admin/forgot-password" : "/forgot-password"}>Forgot Password?</Link>}
      {!admin && <Link className="text-link" href={(register ? "/login" : "/register") + continuation}>{register ? "Sign in instead" : "Create an account"}</Link>}
      {admin && <Link className="text-link" href="/">Back to homepage</Link>}
    </div>
  </div>
}
export function RecoveryForm({ type = "guest" }) {
  const base = "/api/auth/recovery/"
  const [challenge, setChallenge] = useState(null)
  const [identifier, setIdentifier] = useState("")
  const [grant, setGrant] = useState(null)
  const [done, setDone] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const action = useAction()
  useEffect(() => {
    if (!challenge?.expiresAt) return
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [challenge?.expiresAt])
  const expires = challenge?.expiresAt ? Date.parse(challenge.expiresAt) <= now : false
  const remaining = challenge?.resendAt ? Math.max(0, Math.ceil((Date.parse(challenge.resendAt) - now) / 1000)) : 0
  const loginPath = type === "admin" ? "/admin/login" : "/login"
  function begin(mobile) {
    action.run(async () => {
      const next = await api(base + "request", { method: "POST", data: { accountType: type, identifier: mobile } })
      setIdentifier(mobile)
      setNow(Date.now())
      setChallenge(next)
    })
  }
  function submit(event) {
    event.preventDefault()
    const input = formValues(event)
    if (!challenge) { begin(input.identifier); return }
    action.run(async () => {
      if (grant) {
        await api(base + "reset", { method: "POST", data: { ...matching(input), grant, challengeId: challenge.challengeId } })
        setDone(true)
        return
      }
      const response = await api(base + "verify", { method: "POST", data: { ...input, challengeId: challenge.challengeId } })
      setGrant(response.grant)
    })
  }
  if (done) return <div className="panel"><h1>Password updated</h1><p>Sign in with your new password.</p><div className="form-nav"><Link className="button dark" href={loginPath}>Sign In</Link></div></div>
  return <div className="panel">
    <h1>Reset password</h1>
    <form className="stack-form" method="post" onSubmit={submit}>
      {!challenge && <label>Registered mobile number<input name="identifier" type="tel" autoComplete="tel" defaultValue={identifier} required /></label>}
      {challenge && !grant && <p className="field-help">Mobile number {challenge.maskedPhone}</p>}
      {challenge && !grant && !expires && <label>Verification code<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>}
      {grant && <PasswordPair />}
      <FormFeedback error={action.error} message={grant ? null : expires ? "The code has expired. Request another code." : challenge?.message} />
      {(!challenge || grant || !expires) && <button className="button dark" type="submit" disabled={action.pending} aria-busy={action.pending}>
        {action.pending ? "Please wait…" : grant ? "Reset Password" : challenge ? "Verify Code" : "Send SMS Code"}
      </button>}
      {challenge && !grant && <div className="form-nav">
        <button type="button" className="button outline" disabled={action.pending || remaining > 0} onClick={() => begin(identifier)}>{remaining > 0 ? "Resend in " + remaining + "s" : "Resend SMS"}</button>
        <button type="button" className="text-link" disabled={action.pending} onClick={() => setChallenge(null)}>Use another mobile number</button>
      </div>}
    </form>
    <div className="form-nav"><Link className="text-link" href={loginPath}>Back to sign in</Link></div>
  </div>
}

export function ChangePassword({ type = "guest", onExpired }) {
  const guestSession = useGuestSession()
  const action = useAction()
  const [success, setSuccess] = useState(false)
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = formValues(event)
    setSuccess(false)
    action.run(async () => {
      try {
        const account = await api("/api/auth/" + type + "/change-password", { method: "POST", data: matching(values) })
        if (type === "guest") guestSession?.update(account)
      } catch (error) {
        if (error.status === 401) onExpired?.()
        throw error
      }
      form.reset()
      setSuccess(true)
    })
  }
  return <form className="stack-form" method="post" onSubmit={submit}>
    <PasswordField name="currentPassword" label="Current password" /><PasswordPair />
    <FormFeedback error={action.error} message={success ? "Password changed." : ""} />
    <button className="button outline" type="submit" disabled={action.pending}>{action.pending ? "Saving…" : "Change Password"}</button>
  </form>
}
export function Logout({ type = "guest" }) {
  const guestSession = useGuestSession()
  const router = useRouter()
  const action = useAction()
  return <div><button type="button" className="button outline" disabled={action.pending} onClick={() => action.run(async () => {
    await api("/api/auth/" + type + "/logout", { method: "POST" })
    if (type === "guest") guestSession?.update(null)
    window.dispatchEvent(new Event("chaman-logout"))
    router.replace(type === "admin" ? "/admin/login" : "/")
    router.refresh()
  })}><LogOut size={17} /> {action.pending ? "Signing out…" : "Sign Out"}</button><FormFeedback error={action.error} /></div>
}

