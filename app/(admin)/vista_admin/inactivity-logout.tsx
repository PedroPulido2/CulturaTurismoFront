"use client"

import { useCallback, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { ROUTES } from "@/lib/routes"
import { logout as authLogout } from "@/lib/auth"

const INACTIVITY_LIMIT_MS = 5 * 60 * 1000

const ACTIVITY_EVENTS = [
  "mousemove",
  "mousedown",
  "keydown",
  "scroll",
  "touchstart",
  "wheel",
  "click",
] as const

/**
 * Cierra la sesión del panel admin tras 5 minutos sin interacción
 * (mouse, teclado, scroll o tacto). Redirige al login sin confirmación.
 */
export function InactivityLogout() {
  const router = useRouter()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleLogout = useCallback(async () => {
    await authLogout()
    router.replace(ROUTES.autenticacion)
  }, [router])

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(handleLogout, INACTIVITY_LIMIT_MS)
  }, [handleLogout])

  useEffect(() => {
    resetTimer()
    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, resetTimer, { passive: true })
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, resetTimer)
      }
    }
  }, [resetTimer])

  return null
}
