import { ChevronDown, ChevronRight, MapPin } from 'lucide-react'

import { MASCOTS } from '../../data/media.js'
import './LocationFilters.css'

const ALL_REGIONS = 'Todos los departamentos'

// ' (3)' solo si hay sucursales confirmadas (las de demostración no se cuentan).
const countLabel = (count) => (count > 0 ? ` (${count})` : '')

// Filtros de /sucursales. Móvil y tableta: menús desplegables. Escritorio:
// listas de opciones en la columna izquierda. El selector de departamentos solo
// aparece en los países que lo usan (country.hasRegionFilter, según los datos).
// region = null equivale a «Todos los departamentos».
function LocationFilters({ countries, country, region, onCountryChange, onRegionChange }) {
  const mascot = MASCOTS.bolsaCafe
  const showRegions = country.hasRegionFilter
  const regionId = region?.id ?? ''

  return (
    <section className="location-filters" aria-labelledby="filtros-ubicacion">
      <h2 id="filtros-ubicacion" className="location-filters__title">Explora por ubicación</h2>

      <div className="location-filters__selects">
        <label className="location-filters__field">
          País
          <span className="location-filters__control">
            <select value={country.id} onChange={(event) => onCountryChange(event.target.value)}>
              {countries.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        </label>

        {showRegions && (
          <label className="location-filters__field">
            Departamento
            <span className="location-filters__control">
              <select value={regionId} onChange={(event) => onRegionChange(event.target.value)}>
                <option value="">{ALL_REGIONS}</option>
                {country.regions.map((option) => (
                  <option key={option.id} value={option.id}>{option.name}</option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </span>
          </label>
        )}
      </div>

      <div className="location-filters__groups">
        <fieldset className="location-filters__group">
          <legend>Selecciona un país</legend>
          {countries.map((option) => (
            <label key={option.id} className="location-filters__option">
              <input
                type="radio"
                name="pais-sucursales"
                value={option.id}
                checked={country.id === option.id}
                onChange={() => onCountryChange(option.id)}
              />
              <span className="location-filters__choice location-filters__choice--country">
                <span className="location-filters__stamp" aria-hidden="true">{option.code || <MapPin />}</span>
                <span>{option.name}</span>
                <ChevronRight className="location-filters__chevron" aria-hidden="true" />
              </span>
            </label>
          ))}
        </fieldset>

        {showRegions && (
          <fieldset className="location-filters__group">
            <legend>Selecciona un departamento</legend>
            {[{ id: '', name: ALL_REGIONS, branchCount: country.branchCount }, ...country.regions].map((option) => (
              <label key={option.id || 'todos'} className="location-filters__option">
                <input
                  type="radio"
                  name="departamento-sucursales"
                  value={option.id}
                  checked={regionId === option.id}
                  onChange={() => onRegionChange(option.id)}
                />
                <span className="location-filters__choice location-filters__choice--region">
                  <MapPin aria-hidden="true" />
                  <span>{option.name}{countLabel(option.branchCount)}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}

        <img
          src={mascot.src}
          alt=""
          width={mascot.width}
          height={mascot.height}
          loading="lazy"
          decoding="async"
          className="location-filters__illustration"
        />
      </div>
    </section>
  )
}

export default LocationFilters
