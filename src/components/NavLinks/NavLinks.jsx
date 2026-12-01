import { NavLink } from 'react-router-dom'

import { NAV_ITEMS } from '../../data/navigation.js'
import './NavLinks.css'

function NavLinks({ variant = 'sidebar', onNavigate }) {
  return (
    <ul className={`nav-links nav-links--${variant}`}>
      {NAV_ITEMS.map(({ to, label }) => (
        <li key={to}>
          <NavLink to={to} end={to === '/'} className="nav-links__link" onClick={onNavigate}>
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

export default NavLinks
