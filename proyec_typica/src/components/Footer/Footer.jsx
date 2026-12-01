import { Link } from 'react-router-dom'

import Logo from '../Logo/Logo.jsx'
import NavLinks from '../NavLinks/NavLinks.jsx'
import SocialIconLinks from '../SocialIconLinks/SocialIconLinks.jsx'
import './Footer.css'

const FOOTER_NETWORKS = ['instagram', 'tiktok']

function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner container">
        <div className="footer__identity">
          <Link to="/" className="footer__brand">
            <Logo variant="blanco" className="footer__logo" loading="lazy" />
          </Link>
          <p className="footer__copy">© 2026 Typica Café Tostaduría</p>
        </div>

        <nav aria-label="Navegación del pie de página">
          <NavLinks variant="footer" />
        </nav>

        <SocialIconLinks networks={FOOTER_NETWORKS} iconVariant="brand" className="footer__social" />
      </div>
    </footer>
  )
}

export default Footer
