"use client"
import { useEffect, useRef, useState } from "react"
import { api } from "./client-api"

export function useResource(path) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api(path, { signal: controller.signal }).then(
      value => setResult({ path, version, value }),
      error => { if (!controller.signal.aborted) setResult({ path, version, error }) }
    )
    return () => controller.abort()
  }, [path, version])
  const current = result?.path === path && result?.version === version ? result : null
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

