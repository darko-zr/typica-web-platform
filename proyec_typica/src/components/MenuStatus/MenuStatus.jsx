import { useState } from 'react'
import { RotateCcw } from 'lucide-react'

import './MenuStatus.css'

// Estados del menú mientras no hay datos que mostrar.
// status:
//   'loading' — se anuncia a lectores de pantalla; con visible = true también
//               se ve el mensaje (si no, lo visual son los esqueletos).
//   'error'   — mensaje + botón para reintentar. Durante el reintento
//               (retrying = true) el botón sigue montado, para no perder el foco.
//   'empty'   — mensaje de lista vacía.
function MenuStatus({ status, message, visible = false, onRetry, retrying = false }) {
  // true después de pulsar Reintentar: si vuelve a fallar, se avisa explícitamente.
  const [hasRetried, setHasRetried] = useState(false)

  if (status === 'loading') {
    return (
      <p className={visible ? 'menu-status__loading' : 'visually-hidden'} role="status">
        {message}
      </p>
    )
  }

  const handleRetry = () => {
    if (retrying) return
    setHasRetried(true)
    onRetry()
  }

  let retryAnnouncement = ''
  if (retrying) retryAnnouncement = 'Reintentando…'
  else if (hasRetried) retryAnnouncement = 'El reintento no funcionó. Puedes volver a intentarlo.'

  return (
    <div className={`menu-status menu-status--${status}`}>
      <p className="menu-status__message" role={status === 'error' ? 'alert' : undefined}>
        {message}
      </p>
      {status === 'error' && onRetry && (
        <>
          <button
            type="button"
            className="button button--outline"
            onClick={handleRetry}
            aria-disabled={retrying || undefined}
          >
            <RotateCcw aria-hidden="true" />
            {retrying ? 'Reintentando…' : 'Reintentar'}
          </button>
          <p className="visually-hidden" role="status">
            {retryAnnouncement}
          </p>
        </>
      )}
    </div>
  )
}

export default MenuStatus
