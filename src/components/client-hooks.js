"use client"
import { useEffect, useRef, useState } from "react"
import { api } from "./client-api"

export function useResource(path, identity, searchBody) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api(path, { signal: controller.signal, ...(searchBody && { method: "POST", data: JSON.parse(searchBody) }) }).then(
      value => { if (!controller.signal.aborted) setResult({ path, version, identity, searchBody, value }) },
      error => { if (!controller.signal.aborted) setResult({ path, version, identity, searchBody, error }) }
    )
    return () => controller.abort()
  }, [path, version, identity, searchBody])
  const current = result?.path === path && result?.version === version && result?.identity === identity && result?.searchBody === searchBody ? result : null
  return { value: current?.value, error: current?.error, loading: Boolean(path && !current), reload: () => setVersion(v => v + 1) }
}

export function useAction() {
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  async function run(action) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(null)
    try { return await action() } catch (error) { setError(error) }
    finally {
      busy.current = false
      setPending(false)
    }
  }
  return { pending, error, run }
}

