import { useEffect, useState } from 'react'

// Devuelve true mientras el elemento de `ref` está dentro (o cerca, según
// rootMargin) de la ventana. Con once: true deja de observar tras la primera
// vez (útil para cargar contenido diferido una sola vez).
export function useInView(ref, { rootMargin = '0px', threshold = 0, once = false } = {}) {
  // Navegadores sin IntersectionObserver: se considera siempre visible.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') return undefined

    // Proporción mínima visible: el umbral configurado (el menor si es una lista).
    const minRatio = Array.isArray(threshold) ? Math.min(...threshold) : threshold

    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting && entry.intersectionRatio >= minRatio
        setInView(visible)
        if (once && visible) observer.disconnect()
      },
      { rootMargin, threshold },
    )
    observer.observe(element)

    return () => observer.disconnect()
  }, [ref, rootMargin, threshold, once])

  return inView
}
