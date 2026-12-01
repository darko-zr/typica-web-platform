import { useEffect, useState } from 'react'

// Fecha y hora actuales, actualizadas cada `intervalMs` (por defecto, cada minuto).
// Con enabled = false no se programa ningún temporizador.
export function useNow(intervalMs = 60_000, enabled = true) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!enabled) return undefined
    const timer = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs, enabled])

  return now
}
