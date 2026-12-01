import { Link } from 'react-router-dom'

import CartLink from '../CartLink/CartLink.jsx'
import Logo from '../Logo/Logo.jsx'
import NavLinks from '../NavLinks/NavLinks.jsx'
import RetroStripes from '../RetroStripes/RetroStripes.jsx'
import './Sidebar.css'

// Navegación vertical de escritorio (desde 1024 px).
function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar__inner">
        <Link to="/" className="sidebar__brand">
          <Logo variant="negro" className="sidebar__logo" />
        </Link>

        <nav className="sidebar__nav" aria-label="Navegación principal">
          <NavLinks variant="sidebar" />
        </nav>

        <div className="sidebar__footer">
          <CartLink />
        </div>
      </div>

      <RetroStripes orientation="vertical" />
    </aside>
  )
}

export default Sidebar
