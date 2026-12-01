import { useCallback, useEffect, useState } from 'react'

const IDLE = { load: null, attempt: -1, status: 'loading', data: null, error: null }

// Ejecuta una función asíncrona (por ejemplo, de src/services/) y expone su estado:
//   { status: 'loading' | 'success' | 'error', data, error, retrying, recovered, retry }
// recovered: true si los datos llegaron gracias a un reintento.
// `load` debe ser estable (una función importada o memorizada con useCallback);
// la carga se repite cuando cambia `load` o al llamar a retry().
// `peek` (opcional, también estable) devuelve los datos ya disponibles en caché
// o undefined: así, al volver a una página ya cargada, se muestra al instante
// (sin pantalla de carga y con la posición de scroll restaurable).
export function useAsyncData(load, peek) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(IDLE)

  useEffect(() => {
    let cancelled = false

    load().then(
      (data) => {
        if (!cancelled) setResult({ load, attempt, status: 'success', data, error: null })
      },
      (error) => {
        if (!cancelled) setResult({ load, attempt, status: 'error', data: null, error })
      },
    )

    return () => {
      cancelled = true
    }
  }, [load, attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  if (result.load === load && result.attempt === attempt) {
    return {
      status: result.status,
      data: result.data,
      error: result.error,
      retrying: false,
      recovered: result.status === 'success' && attempt > 0,
      retry,
    }
  }

  // La petición actual aún no respondió.
  const cached = peek?.()
  if (cached !== undefined) {
    return { status: 'success', data: cached, error: null, retrying: false, recovered: false, retry }
  }

  // Reintento tras un error: se mantiene el error (y su botón) mientras tanto,
  // para no perder el foco del teclado.
  if (result.load === load && result.status === 'error') {
    return { status: 'error', data: null, error: result.error, retrying: true, recovered: false, retry }
  }

  // Mientras tanto, "loading" (nunca se muestran datos de otra categoría).
  return { status: 'loading', data: null, error: null, retrying: false, recovered: false, retry }
}
