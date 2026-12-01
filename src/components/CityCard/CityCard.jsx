import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import LocationPhoto from '../LocationPhoto/LocationPhoto.jsx'
import { formatBranchCount } from '../../utils/locations.js'
import './CityCard.css'

// Ancho aproximado de la foto en pantalla, para elegir el tamaño adecuado.
const PHOTO_SIZES = '(min-width: 1024px) 18rem, (min-width: 768px) 33vw, 50vw'

// Tarjeta de una ciudad: toda la superficie es un enlace a sus sucursales.
// number: número de orden como recurso gráfico ('01', '02'…), decorativo.
// Muestra la cantidad de sucursales solo si hay sucursales reales registradas.
// Con city = null es un esqueleto de carga del mismo tamaño.
function CityCard({ city, number }) {
  if (!city) {
    return (
      <div className="city-card city-card--skeleton" aria-hidden="true">
        <span className="city-card__media" />
        <span className="city-card__body" />
      </div>
    )
  }

  return (
    <Link to={`/sucursales/${city.slug}`} className="city-card">
      <span className="city-card__media">
        <LocationPhoto image={city.image} decorative sizes={PHOTO_SIZES} />
        {number && (
          <span className="city-card__number" aria-hidden="true">
            {number}
          </span>
        )}
      </span>

      <span className="city-card__body">
        <span className="city-card__heading">
          <h2 className="city-card__name">{city.name}</h2>
          {city.country && <span className="city-card__country">{city.country}</span>}
        </span>

        <span className="city-card__footer">
          {city.branchCount > 0 && (
            <span className="city-card__count">{formatBranchCount(city.branchCount)}</span>
          )}
          <span className="city-card__cta">
            Ver sucursales
            <ArrowRight className="city-card__arrow" aria-hidden="true" />
          </span>
        </span>
      </span>
    </Link>
  )
}

export default CityCard
