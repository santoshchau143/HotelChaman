"use client"
export default function ErrorPage({ reset }) {
  return <div className="shell section"><h1>Something went wrong</h1><p>Try again in a moment.</p><div className="form-nav"><button className="button dark" onClick={reset}>Try Again</button></div></div>
}
