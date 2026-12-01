import { Clock, MapPin, Phone } from 'lucide-react'

import LocationPhoto from '../LocationPhoto/LocationPhoto.jsx'
import WhatsAppButton from '../WhatsAppButton/WhatsAppButton.jsx'
import { formatOpeningHours } from '../../utils/openingHours.js'
import './BranchCard.css'

const PHOTO_SIZES = '(min-width: 1280px) 25vw, (min-width: 1024px) 36vw, (min-width: 768px) 50vw, 100vw'

// Tarjeta de una sucursal: foto, nombre, dirección, horarios y dos botones
// (Google Maps y WhatsApp). Todo sale de los datos de la sucursal; los botones
// sin destino real se muestran desactivados.
// wide: única tarjeta del listado; en contenedores anchos, foto a la izquierda.
function BranchCard({ branch, heading: Heading = 'h3', wide = false }) {
  const titleId = `sucursal-${branch.id}`
  const hours = formatOpeningHours(branch.openingHours)
  const hasTags = branch.isPending

  return (
    <article className={`branch-card${wide ? ' branch-card--wide' : ''}`} aria-labelledby={titleId}>
      <div className="branch-card__media">
        <LocationPhoto
          image={branch.image}
          sizes={PHOTO_SIZES}
          placeholderLabel="Foto de la sucursal pendiente"
          decorative={branch.imageIsIllustrative}
        />
        <span className="branch-card__location">{branch.city}</span>
      </div>

      <div className="branch-card__body">
        <Heading id={titleId} className="branch-card__name">{branch.name}</Heading>

        {hasTags && (
          <p className="branch-card__tags">
            {branch.isPending && (
              <span className="branch-card__tag branch-card__tag--pending">Datos por confirmar</span>
            )}
          </p>
        )}

        {branch.description && <p className="branch-card__description">{branch.description}</p>}

        <ul className="branch-card__details" role="list">
          <li className="branch-card__detail branch-card__detail--address">
            <MapPin className="branch-card__icon" aria-hidden="true" />
            {branch.address ? (
              <span className="branch-card__address">
                <span className="visually-hidden">Dirección: </span>
                {branch.address}
                {branch.pendingNote && (
                  <small className="branch-card__note">{branch.pendingNote}</small>
                )}
              </span>
            ) : (
              <span className="branch-card__pending">Dirección por confirmar</span>
            )}
          </li>

          <li className="branch-card__detail">
            <Clock className="branch-card__icon" aria-hidden="true" />
            {hours.length > 0 ? (
              <span className="branch-card__hours">
                <span className="visually-hidden">Horario: </span>
                {hours.map((row) => (
                  <span key={`${row.days} ${row.hours}`} className="branch-card__hours-row">
                    <strong>{row.days}</strong> {row.hours}
                  </span>
                ))}
              </span>
            ) : (
              <span className="branch-card__pending">Horario por confirmar</span>
            )}
          </li>

          {branch.phones.length > 0 && (
            <li className="branch-card__detail">
              <Phone className="branch-card__icon" aria-hidden="true" />
              <span className="branch-card__phones">
                <span className="visually-hidden">
                  {branch.phones.length > 1 ? 'Teléfonos: ' : 'Teléfono: '}
                </span>
                {branch.phones.map((phone) => (
                  <a key={phone.url} href={phone.url} className="branch-card__phone">
                    {phone.label}
                  </a>
                ))}
              </span>
            </li>
          )}
        </ul>

        <div className="branch-card__actions">
          {branch.directionsUrl ? (
            <a
              href={branch.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="button button--primary"
            >
              <MapPin aria-hidden="true" />
              Cómo llegar
              <span className="visually-hidden"> · {branch.name}, en Google Maps (se abre en otra pestaña)</span>
            </a>
          ) : (
            <button type="button" className="button" disabled>
              <MapPin aria-hidden="true" />
              <span>
                Cómo llegar
                <span className="visually-hidden"> · {branch.name}</span>
                <small>Ubicación por confirmar</small>
              </span>
            </button>
          )}

          <WhatsAppButton url={branch.whatsappUrl} context={branch.name} shape="pill" />
        </div>
      </div>
    </article>
  )
}

export default BranchCard
