import './CheckerStripe.css'

// Franja decorativa de cuadros tipo tablero de ajedrez (dos filas).
// tone: 'cafe' (café y crema) | 'amarillo' (café y amarillo).
function CheckerStripe({ tone = 'cafe', className = '' }) {
  return (
    <div
      className={`checker-stripe checker-stripe--${tone} ${className}`.trim()}
      aria-hidden="true"
    />
  )
}

export default CheckerStripe
