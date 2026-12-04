import { useEffect, useState } from 'react'
import { DEFAULT_SESSION_MINUTES, fetchSessionMinutes } from './api'

/** Duración configurada de cada sesión (min), compartida por toda la app. */
let cache: number | null = null
const listeners = new Set<(n: number) => void>()

export function setSessionMinutesCache(n: number) {
  cache = n
  listeners.forEach((l) => l(n))
}

export function useSessionMinutes(): number {
  const [minutes, setMinutes] = useState(cache ?? DEFAULT_SESSION_MINUTES)
  useEffect(() => {
    listeners.add(setMinutes)
    if (cache === null) fetchSessionMinutes().then(setSessionMinutesCache).catch(() => {})
    return () => { listeners.delete(setMinutes) }
  }, [])
  return minutes
}
