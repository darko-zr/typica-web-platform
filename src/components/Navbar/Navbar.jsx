import { Link } from 'react-router-dom'

import CartLink from '../CartLink/CartLink.jsx'
import Logo from '../Logo/Logo.jsx'
import NavLinks from '../NavLinks/NavLinks.jsx'
import RetroStripes from '../RetroStripes/RetroStripes.jsx'
import './Navbar.css'

// Barra superior horizontal de escritorio (desde 1024 px) para todas las páginas
// excepto la de inicio, que usa la barra lateral. En móvil se usa MobileHeader.
function Navbar() {
  return (
    <header className="navbar">
      <div className="navbar__bar">
        <Link to="/" className="navbar__brand">
          <Logo variant="negro" className="navbar__logo" />
        </Link>

        <nav className="navbar__nav" aria-label="Navegación principal">
          <NavLinks variant="topbar" />
        </nav>

        <CartLink />
      </div>

      <RetroStripes orientation="horizontal" />
    </header>
  )
}

export default Navbar
