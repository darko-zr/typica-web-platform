import SocialIcon from '../SocialIcon/SocialIcon.jsx'
import './WhatsAppButton.css'

// Botón de WhatsApp con el logotipo oficial (blanco) y fondo verde de WhatsApp.
// url: enlace https://wa.me/... o null. Sin destino real el botón se muestra
// igual, pero desactivado y con el aviso `pendingLabel` (no se inventa ningún número).
// label: texto visible. context: texto extra solo para lectores de pantalla
// (p. ej. el nombre de la sucursal). shape: 'rounded' (por defecto) | 'pill'.
function WhatsAppButton({
  url,
  label = 'WhatsApp',
  pendingLabel = 'Número por confirmar',
  context = '',
  shape = 'rounded',
  className = '',
}) {
  const classes = `whatsapp-button whatsapp-button--${shape} ${className}`.trim()
  const logo = <SocialIcon name="whatsapp" variant="brand" className="whatsapp-button__logo" />

  if (!url) {
    return (
      <button type="button" className={`${classes} whatsapp-button--disabled`} disabled>
        {logo}
        <span className="whatsapp-button__text">
          {label}
          {context && <span className="visually-hidden"> · {context}</span>}
          <small className="whatsapp-button__note">{pendingLabel}</small>
        </span>
      </button>
    )
  }

  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={classes}>
      {logo}
      <span className="whatsapp-button__text">
        {label}
        <span className="visually-hidden">
          {context ? ` · ${context}` : ''} (se abre en otra pestaña)
        </span>
      </span>
    </a>
  )
}

export default WhatsAppButton
