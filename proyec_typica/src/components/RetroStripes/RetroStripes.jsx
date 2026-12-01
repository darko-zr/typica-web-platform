import './RetroStripes.css'

// Franjas amarillo / naranja / rojo, motivo gráfico retro de la marca.
// orientation: 'horizontal' | 'vertical'. thick: franjas más gruesas (separadores).
function RetroStripes({ orientation = 'horizontal', thick = false, className = '' }) {
  const thickClass = thick ? 'retro-stripes--thick' : ''

  return (
    <div
      className={`retro-stripes retro-stripes--${orientation} ${thickClass} ${className}`
        .replace(/\s+/g, ' ')
        .trim()}
      aria-hidden="true"
    >
      <span className="retro-stripes__band retro-stripes__band--amarillo" />
      <span className="retro-stripes__band retro-stripes__band--naranja" />
      <span className="retro-stripes__band retro-stripes__band--rojo" />
    </div>
  )
}

export default RetroStripes
