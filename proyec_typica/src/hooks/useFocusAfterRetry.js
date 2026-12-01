import { useEffect } from 'react'

// Tras un reintento que termina bien, el botón "Reintentar" desaparece y el
// foco del teclado se perdería (queda en <body>). En ese caso se mueve al
// contenedor indicado (que debe tener tabIndex={-1}). Si el usuario ya movió
// el foco a otro sitio, no se toca.
export function useFocusAfterRetry(targetRef, { status, recovered }) {
  useEffect(() => {
    if (status !== 'success' || !recovered) return

    const active = document.activeElement
    if (!active || active === document.body) {
      targetRef.current?.focus({ preventScroll: false })
    }
  }, [targetRef, status, recovered])
}
