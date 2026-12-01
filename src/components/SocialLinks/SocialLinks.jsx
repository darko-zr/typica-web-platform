import { CONTACT_INFO, SOCIAL_LINKS, getWhatsAppUrl } from '../../data/contact.js'
import SocialIcon from '../SocialIcon/SocialIcon.jsx'
import './SocialLinks.css'

// Sección "El café sabe mejor en compañía" con las redes sociales de Typica.
// Las redes sin enlace oficial (url: null) se muestran sin enlace.
function SocialLinks() {
  const links = SOCIAL_LINKS.map((link) => ({
    ...link,
    // WhatsApp puede salir del número de contacto si no tiene url propia.
    url: link.url ?? (link.id === 'whatsapp' ? getWhatsAppUrl(CONTACT_INFO.whatsapp) : null),
  }))
  const hasPending = links.some((link) => !link.url)

  return (
    <section className="social-links" aria-labelledby="redes-titulo">
      <div className="social-links__inner container">
        <h2 id="redes-titulo" className="social-links__title">
          El café sabe mejor en compañía
        </h2>
        <p className="social-links__subtitle">Seguinos y sé parte de nuestra comunidad</p>

        <ul className="social-links__list">
          {links.map((link) => (
            <li key={link.id}>
              {link.url ? (
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-links__item social-links__item--link"
                >
                  <span className="social-links__badge">
                    <SocialIcon name={link.id} className="social-links__icon" />
                  </span>
                  <span className="social-links__name">{link.label}</span>
                  <span className="visually-hidden">(se abre en una pestaña nueva)</span>
                </a>
              ) : (
                <span className="social-links__item">
                  <span className="social-links__badge">
                    <SocialIcon name={link.id} className="social-links__icon" />
                  </span>
                  <span className="social-links__name">{link.label}</span>
                  <span className="visually-hidden">(enlace por confirmar)</span>
                </span>
              )}
            </li>
          ))}
        </ul>

        {hasPending && (
          <p className="social-links__note">Enlaces oficiales por confirmar.</p>
        )}
      </div>
    </section>
  )
}

export default SocialLinks
