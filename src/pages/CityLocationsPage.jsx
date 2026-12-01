import { useCallback, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import BranchList from '../components/BranchList/BranchList.jsx'
import CitySelector from '../components/CitySelector/CitySelector.jsx'
import MenuStatus from '../components/MenuStatus/MenuStatus.jsx'
import PageBanner from '../components/PageBanner/PageBanner.jsx'
import { useAsyncData } from '../hooks/useAsyncData.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { useFocusAfterRetry } from '../hooks/useFocusAfterRetry.js'
import { getCityView, peekCityView } from '../services/locationsService.js'
import { formatBranchCount } from '../utils/locations.js'
import './CityLocationsPage.css'

function BackToCitiesLink() {
  return (
    <Link to="/sucursales" className="city-locations__back">
      <ArrowLeft className="city-locations__back-icon" aria-hidden="true" />
      Todas las sucursales
    </Link>
  )
}

function getTitle(status, view) {
  if (status !== 'success') return 'Sucursales'
  return view.city ? `${view.city.name} · Sucursales` : 'Ciudad no encontrada'
}

// "Bolivia · 3 sucursales" (la cantidad solo si hay sucursales reales).
function getSubtitle(city) {
  const count = city.branchCount > 0 ? formatBranchCount(city.branchCount) : null
  return [city.country, count].filter(Boolean).join(' · ') || null
}

// Página /sucursales/:citySlug: una sola página reutilizable para todas las
// ciudades. Los datos llegan desde locationsService (hoy locales, mañana la API).
function CityLocationsPage() {
  const { citySlug } = useParams()
  const loadView = useCallback(() => getCityView(citySlug), [citySlug])
  const peekView = useCallback(() => peekCityView(citySlug), [citySlug])
  const { status, data: view, retrying, recovered, retry } = useAsyncData(loadView, peekView)
  const pageRef = useRef(null)
  useFocusAfterRetry(pageRef, { status, recovered })
  useDocumentTitle(getTitle(status, view))

  if (status === 'loading' || status === 'error') {
    return (
      <article className="city-locations">
        <div className="city-locations__top container">
          <BackToCitiesLink />
        </div>

        <PageBanner />

        <div className="city-locations__body container">
          {status === 'loading' ? (
            <MenuStatus status="loading" message="Cargando sucursales…" visible />
          ) : (
            <MenuStatus
              status="error"
              message="No pudimos cargar las sucursales de esta ciudad. Inténtalo de nuevo en unos segundos."
              onRetry={retry}
              retrying={retrying}
            />
          )}
        </div>
      </article>
    )
  }

  const { city, cities, branches } = view

  if (!city) {
    return (
      <section
        ref={pageRef}
        className="city-locations city-locations--missing container section"
        tabIndex={-1}
      >
        <h1>Ciudad no encontrada</h1>
        <p>La ciudad que buscas no existe o todavía no tiene sucursales disponibles.</p>
        <BackToCitiesLink />
      </section>
    )
  }

  return (
    <article ref={pageRef} className="city-locations" tabIndex={-1}>
      <div className="city-locations__top container">
        <BackToCitiesLink />
      </div>

      <PageBanner
        image={city.image}
        title={city.name}
        subtitle={getSubtitle(city)}
      />

      <div className="city-locations__body container">
        <CitySelector cities={cities} activeSlug={city.slug} />

        {branches.length > 0 ? (
          <BranchList
            branches={branches}
            cardHeading="h2"
            label={`Sucursales en ${city.name}`}
          />
        ) : (
          <MenuStatus
            status="empty"
            message={`Todavía no hay sucursales registradas en ${city.name}.`}
          />
        )}
      </div>
    </article>
  )
}

export default CityLocationsPage
