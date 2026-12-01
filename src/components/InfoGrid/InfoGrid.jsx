import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  INFO_GRID_NETWORKS,
  INFO_GRID_PHOTOS,
  OPENING_HOURS,
} from '../../data/home.js'
import { useAsyncData } from '../../hooks/useAsyncData.js'
import { getLocationDirectory, peekLocationDirectory } from '../../services/locationsService.js'
import SocialIconLinks from '../SocialIconLinks/SocialIconLinks.jsx'
import './InfoGrid.css'

// Ancho de las fotos en pantalla: un cuarto desde 768 px; en móvil, media
// pantalla (o la pantalla completa en las celdas dobles).
const PHOTO_SIZES = '(min-width: 768px) 25vw, 50vw'
const WIDE_PHOTO_SIZES = '(min-width: 768px) 25vw, 100vw'

// Celda con una foto que llena por completo su celda (object-fit: cover), sin textos encima.
// Sin foto, la celda queda como un bloque café liso del mismo tamaño.
function renderPhoto(photo, className = '', sizes = PHOTO_SIZES) {
  if (!photo?.src) {
    return (
      <div
        className={`info-grid__cell info-grid__cell--photo info-grid__cell--empty ${className}`.trim()}
        aria-hidden="true"
      />
    )
  }

  return (
    <figure className={`info-grid__cell info-grid__cell--photo ${className}`.trim()}>
      <img
        src={photo.src}
        srcSet={photo.srcSet}
        sizes={photo.srcSet ? sizes : undefined}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        decoding="async"
        className="info-grid__image"
        style={photo.position ? { objectPosition: photo.position } : undefined}
      />
    </figure>
  )
}

// Cuadrícula de inicio: 4 columnas × 2 filas de cuadros unidos que alternan
// información (fondos sólidos de la marca) y fotografías.
//   [ Horarios ][ Foto     ][ Foto     ][ Redes ]
//   [ Foto     ][ Sucursales (2 cuadros) ][ Foto  ]
function InfoGrid() {
  const { data: countries } = useAsyncData(getLocationDirectory, peekLocationDirectory)

  return (
    <section className="info-grid" aria-label="Horarios, redes y sucursales de Typica">
      <div className="info-grid__cell info-grid__cell--hours">
        <h2 className="info-grid__title">Horarios</h2>
        {OPENING_HOURS.map((item) => (
          <p key={item.days} className="info-grid__hours">
            <span className="info-grid__chunk">{item.days}:</span>{' '}
            <span className="info-grid__chunk">{item.hours}</span>
          </p>
        ))}
      </div>

      {renderPhoto(INFO_GRID_PHOTOS.second)}
      {renderPhoto(INFO_GRID_PHOTOS.third)}

      <div className="info-grid__cell info-grid__cell--social">
        <h2 className="info-grid__title">Nuestras redes</h2>
        <SocialIconLinks
          networks={INFO_GRID_NETWORKS}
          label="Nuestras redes"
          className="info-grid__social"
        />
      </div>

      {renderPhoto(INFO_GRID_PHOTOS.fifth, 'info-grid__cell--wide-mobile', WIDE_PHOTO_SIZES)}

      <div className="info-grid__cell info-grid__cell--branches">
        <h2 className="info-grid__title">Sucursales</h2>
        {/* Ciudades agrupadas por país: cada grupo en su línea, sin columnas desparejas */}
        <ul className="info-grid__branches">
          {countries?.filter((country) => country.cityNames.length > 0).map((country) => (
            <li key={country.id} className="info-grid__country">
              <span className="info-grid__country-name">{country.name}</span>
              <span className="info-grid__cities">{country.cityNames.join(' · ')}</span>
            </li>
          ))}
        </ul>
        <Link to="/sucursales" className="info-grid__link">
          Ver sucursales
          <ArrowRight className="info-grid__link-icon" aria-hidden="true" />
        </Link>
      </div>

      {renderPhoto(INFO_GRID_PHOTOS.eighth, 'info-grid__cell--wide-mobile', WIDE_PHOTO_SIZES)}
    </section>
  )
}

export default InfoGrid
