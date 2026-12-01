import { Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import CartLink from '../CartLink/CartLink.jsx'
import Logo from '../Logo/Logo.jsx'
import NavLinks from '../NavLinks/NavLinks.jsx'
import RetroStripes from '../RetroStripes/RetroStripes.jsx'
import './MobileHeader.css'

const DESKTOP_QUERY = '(min-width: 1024px)'
const CONTENT_ID = 'contenido'

// Barra superior con menú hamburguesa (hasta 1023 px).
function MobileHeader() {
  const [isOpen, setIsOpen] = useState(false)
  const toggleRef = useRef(null)
  const location = useLocation()

  // Cerrar el menú en cualquier cambio de página, también con Atrás/Adelante.
  // (Ajuste de estado durante el render, patrón recomendado por React.)
  const [lastLocationKey, setLastLocationKey] = useState(location.key)
  if (lastLocationKey !== location.key) {
    setLastLocationKey(location.key)
    setIsOpen(false)
  }

  const closeMenu = () => setIsOpen(false)

  useEffect(() => {
    if (!isOpen) return undefined

    // Cerrar con Escape y devolver el foco al botón.
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        toggleRef.current?.focus()
      }
    }

    // Cerrar si la ventana pasa a tamaño escritorio.
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const handleDesktop = (event) => {
      if (event.matches) setIsOpen(false)
    }

    // Evitar que la página se desplace detrás del menú abierto.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // El contenido y el pie quedan detrás del menú abierto.
    const covered = document.querySelectorAll(`#${CONTENT_ID}, .footer`)
    covered.forEach((element) => { element.inert = true })

    document.addEventListener('keydown', handleKeyDown)
    desktop.addEventListener('change', handleDesktop)

    return () => {
      document.body.style.overflow = previousOverflow
      covered.forEach((element) => { element.inert = false })
      document.removeEventListener('keydown', handleKeyDown)
      desktop.removeEventListener('change', handleDesktop)
    }
  }, [isOpen])

  return (
    <header className="mobile-header" data-sticky-header>
      <div className="mobile-header__bar">
        <Link to="/" className="mobile-header__brand" onClick={closeMenu}>
          <Logo variant="negro" className="mobile-header__logo" />
        </Link>

        <div className="mobile-header__actions">
          <CartLink compact onClick={closeMenu} />
          <button
            ref={toggleRef}
            type="button"
            className="mobile-header__toggle"
            aria-expanded={isOpen}
            aria-controls="menu-movil"
            aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setIsOpen((open) => !open)}
          >
            {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <RetroStripes orientation="horizontal" />

      {isOpen && (
        <div className="mobile-header__backdrop" onClick={closeMenu} aria-hidden="true" />
      )}

      <nav
        id="menu-movil"
        className="mobile-header__menu"
        aria-label="Navegación principal"
        hidden={!isOpen}
        // inert: mientras dura la animación de cierre, el teclado ya no entra en el panel
        inert={!isOpen}
      >
        <NavLinks variant="mobile" onNavigate={closeMenu} />
      </nav>
    </header>
  )
}

export default MobileHeader
