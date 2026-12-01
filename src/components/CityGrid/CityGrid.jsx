import CityCard from '../CityCard/CityCard.jsx'
import { formatOrderNumber } from '../../utils/locations.js'
import './CityGrid.css'

// Ciudades en filas centradas: 4 por fila en escritorio (7 ciudades = 4 + 3,
// con la segunda fila centrada), 3 en tablet, 2 en móvil y 1 en pantallas
// muy estrechas. Todas las tarjetas tienen el mismo ancho.
// Con loading = true muestra `placeholderCount` esqueletos del mismo tamaño.
function CityGrid({ cities = [], loading = false, placeholderCount = 7 }) {
  if (loading) {
    return (
      <ul className="city-grid" aria-hidden="true">
        {Array.from({ length: placeholderCount }, (_, index) => (
          <li key={index} className="city-grid__item">
            <CityCard city={null} />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className="city-grid">
      {cities.map((city, index) => (
        <li key={city.id} className="city-grid__item">
          <CityCard city={city} number={formatOrderNumber(index)} />
        </li>
      ))}
    </ul>
  )
}

export default CityGrid
