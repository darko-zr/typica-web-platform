import { useEffect } from 'react'

const SITE_NAME = 'Typica Café Tostaduría'

// Cambia el título de la pestaña del navegador mientras la página está visible:
// "Cafés · Menú · Typica Café Tostaduría". Al salir se restaura el anterior.
export function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME
    return () => {
      document.title = previous
    }
  }, [title])
}
