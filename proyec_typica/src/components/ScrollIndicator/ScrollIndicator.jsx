import { ChevronDown } from 'lucide-react'

import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'
import './ScrollIndicator.css'

// Botón discreto que desplaza la página justo debajo de la sección que lo contiene.
function ScrollIndicator({ className = '' }) {
  const prefersReducedMotion = usePrefersReducedMotion()

  const handleClick = (event) => {
    const section = event.currentTarget.closest('section')
    if (!section) return

    // Descontar la barra superior fija del móvil, si está visible.
    const header = document.querySelector('[data-sticky-header]')
    const headerHeight = header ? header.getBoundingClientRect().height : 0

    window.scrollTo({
      top: section.getBoundingClientRect().bottom + window.scrollY - headerHeight,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }

  return (
    <button
      type="button"
      className={`scroll-indicator ${className}`.trim()}
      onClick={handleClick}
    >
      <ChevronDown className="scroll-indicator__icon" aria-hidden="true" />
      <span className="visually-hidden">Bajar a la siguiente sección</span>
    </button>
  )
}

export default ScrollIndicator
