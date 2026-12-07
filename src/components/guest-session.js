"use client"
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { api } from "./client-api"

const GuestSession = createContext(null)

export function useGuestSession() {
  return useContext(GuestSession)
}

export function GuestSessionProvider({ children }) {
  const [session, setSession] = useState({ guest: undefined, expired: false })
  const pending = useRef(null)
  const update = useCallback((account, expired = false) => {
    pending.current?.abort()
    setSession({ guest: account, expired })
  }, [])
  const refresh = useCallback(() => {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    api("/api/auth/guest/me?optional=1", { signal: controller.signal }).then(
      ({ account, expired }) => {
        if (!controller.signal.aborted) setSession(previous => ({
          guest: account, expired: !account && (expired || previous.expired || Boolean(previous.guest))
        }))
      },
      () => { /* Retain the last known session when the lookup is unavailable. */ }
    ).finally(() => {
      if (pending.current === controller) pending.current = null
    })
  }, [])

  useEffect(() => {
    refresh()
    function onFocus() {
      if (document.visibilityState === "visible") refresh()
    }
    function onPageShow(event) {
      if (event.persisted) refresh()
    }
    window.addEventListener("focus", onFocus)
    window.addEventListener("pageshow", onPageShow)
    return () => {
      pending.current?.abort()
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("pageshow", onPageShow)
    }
  }, [refresh])

  return <GuestSession.Provider value={{ ...session, update, refresh }}>{children}</GuestSession.Provider>
}
