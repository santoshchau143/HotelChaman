"use client"
import { Eye, EyeOff, LogOut } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useId, useState } from "react"
import { api, formValues } from "./client-api"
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
export function safeNext(value) {
  if (!value || typeof value !== "string" || !/^\/(?:profile|booking|checkout)(?:[/?]|$)/.test(value) || /[\\\r\n]/.test(value)) return "/profile"
  return value
}
export function AuthForm({ type = "guest", register = false, next }) {
  const router = useRouter()
  const action = useAction()
  const admin = type === "admin"
  const target = admin ? "/admin/dashboard" : safeNext(next)
  const continuation = next ? "?next=" + encodeURIComponent(target) : ""
  function submit(event) {
    event.preventDefault()
    const values = formValues(event)
    action.run(async () => {
      await api("/api/auth/" + type + (register ? "/register" : "/login"), { method: "POST", data: register ? matching(values) : values })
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
      <FormFeedback error={action.error} />
      <button className="button dark" type="submit" disabled={action.pending}>{action.pending ? "Please wait…" : register ? "Register" : "Sign In"}</button>
    </form>
    <div className="form-nav">
      {!register && <Link className="text-link" href={admin ? "/admin/forgot-password" : "/forgot-password"}>Forgot Password?</Link>}
      {!admin && <Link className="text-link" href={(register ? "/login" : "/register") + continuation}>{register ? "Sign in instead" : "Create an account"}</Link>}
      {admin && <Link className="text-link" href="/">Back to homepage</Link>}
    </div>
  </div>
}
export function RecoveryForm({ type = "guest", verification = false, onVerified }) {
  const [challenge, setChallenge] = useState(null)
  const [grant, setGrant] = useState(null)
  const [message, setMessage] = useState("")
  const [done, setDone] = useState(false)
  const action = useAction()
  const admin = type === "admin"
  const base = verification ? "/api/auth/guest/phone/" : "/api/auth/recovery/"
  function submit(event) {
    event.preventDefault()
    const input = formValues(event)
    action.run(async () => {
      if (grant) {
        await api(base + "reset", { method: "POST", data: { ...matching(input), grant, challengeId: challenge } })
        setDone(true)
        return
      }
      if (challenge) {
        const result = await api(base + "verify", { method: "POST", data: { ...input, challengeId: challenge } })
        if (verification) onVerified?.()
        else {
          setGrant(result.grant)
          setMessage("")
        }
        return
      }
      const data = await api(base + "request", { method: "POST", data: verification ? {} : { accountType: type, channel: "sms", ...input } })
      setChallenge(data.challengeId)
      setMessage(data.message)
    })
  }
  if (done) return <div className="panel"><h1>Password updated</h1><p>Sign in with your new password.</p><div className="form-nav"><Link className="button dark" href={admin ? "/admin/login" : "/login"}>Sign In</Link></div></div>
  return <div className={verification ? "" : "panel"}>
    {verification ? <h3>Verify mobile</h3> : <h1>Reset password</h1>}
    <form className="stack-form" method="post" onSubmit={submit}>
      {!challenge && !verification && <>
        <label>{admin ? "Registered email or mobile number" : "Registered mobile number"}<input name="identifier" type={admin ? "text" : "tel"} autoComplete="username" required /></label>
        {admin && <label>Send code by<select name="channel"><option value="email">Email</option><option value="sms">SMS</option></select></label>}
      </>}
      {challenge && !grant && <label>Verification code<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required /></label>}
      {grant && <PasswordPair />}
      <FormFeedback error={action.error} message={message} />
      <button className="button dark" type="submit" disabled={action.pending}>{action.pending ? "Please wait…" : grant ? "Reset Password" : challenge ? "Verify Code" : "Send Code"}</button>
      {challenge && !grant && <button type="button" className="text-link" onClick={() => { setChallenge(null); setMessage("") }}>Request a new code</button>}
    </form>
    {!verification && <div className="form-nav"><Link href={admin ? "/admin/login" : "/login"} className="text-link">Back to sign in</Link></div>}
  </div>
}
export function ChangePassword({ type = "guest" }) {
  const action = useAction()
  const [success, setSuccess] = useState(false)
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = formValues(event)
    setSuccess(false)
    action.run(async () => {
      await api("/api/auth/" + type + "/change-password", { method: "POST", data: matching(values) })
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
  const router = useRouter()
  const action = useAction()
  return <div><button type="button" className="button outline" disabled={action.pending} onClick={() => action.run(async () => {
    await api("/api/auth/" + type + "/logout", { method: "POST" })
    window.dispatchEvent(new Event("chaman-logout"))
    router.replace(type === "admin" ? "/admin/login" : "/")
    router.refresh()
  })}><LogOut size={17} /> {action.pending ? "Signing out…" : "Sign Out"}</button><FormFeedback error={action.error} /></div>
}

