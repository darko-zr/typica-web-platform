import { CONTACT_INFO, getWhatsAppUrl } from '../../data/contact.js'
import { SOCIAL_NETWORKS } from '../../data/social.js'
import SocialIcon from '../SocialIcon/SocialIcon.jsx'
import './SocialIconLinks.css'

// Fila de iconos de redes sociales, en el orden recibido.
// Las redes con enlace oficial abren en una pestaña nueva; las demás muestran
// solo el icono (con nombre accesible) hasta que se confirme su enlace.
// networks: ids de SOCIAL_NETWORKS. iconVariant: 'line' | 'brand' (ver SocialIcon).
// className: modificador visual del bloque.
function SocialIconLinks({
  networks,
  label = 'Redes sociales de Typica',
  iconVariant = 'line',
  className = '',
}) {
  return (
    <ul className={`social-icon-links ${className}`.trim()} aria-label={label}>
      {networks.map((id) => {
        const network = SOCIAL_NETWORKS[id]
        const url =
          network.url ?? (id === 'whatsapp' ? getWhatsAppUrl(CONTACT_INFO.whatsapp) : null)

        return (
          <li key={id}>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-links__item social-icon-links__item--link"
              >
                <SocialIcon name={id} variant={iconVariant} className="social-icon-links__icon" />
                <span className="visually-hidden">
                  {network.label} (se abre en una pestaña nueva)
                </span>
              </a>
            ) : (
              <span className="social-icon-links__item">
                <SocialIcon name={id} variant={iconVariant} className="social-icon-links__icon" />
                <span className="visually-hidden">{network.label} (enlace por confirmar)</span>
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default SocialIconLinks
