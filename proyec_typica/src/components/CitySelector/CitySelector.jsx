import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'

import './CitySelector.css'

// Selector de ciudad para cambiar de ubicación sin volver a la página general.
// En pantallas estrechas se desplaza horizontalmente dentro de sí mismo
// (nunca la página) y centra automáticamente la ciudad activa.
function CitySelector({ cities, activeSlug }) {
  const listRef = useRef(null)

  useEffect(() => {
    const list = listRef.current
    const active = list?.querySelector('[aria-current="page"]')
    if (!list || !active) return

    // Solo desplazamiento horizontal: scrollIntoView movería también la página.
    const left = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2
    list.scrollTo({ left: Math.max(0, left) })
  }, [activeSlug])

  return (
    <nav className="city-selector" aria-labelledby="city-selector-title">
      <p id="city-selector-title" className="city-selector__title">
        Cambiar de ciudad
      </p>
      <ul ref={listRef} className="city-selector__list">
        {cities.map((city) => (
          <li key={city.id} className="city-selector__item">
            <NavLink to={`/sucursales/${city.slug}`} className="city-selector__link">
              {city.name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default CitySelector
