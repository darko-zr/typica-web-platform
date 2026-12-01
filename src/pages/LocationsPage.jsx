import { MapPin } from 'lucide-react'
import { useRef, useState } from 'react'

import BranchList from '../components/BranchList/BranchList.jsx'
import LocationFilters from '../components/LocationFilters/LocationFilters.jsx'
import LocationPhoto from '../components/LocationPhoto/LocationPhoto.jsx'
import MenuStatus from '../components/MenuStatus/MenuStatus.jsx'
import PageBanner from '../components/PageBanner/PageBanner.jsx'
import { PAGE_BANNERS } from '../data/media.js'
import { useAsyncData } from '../hooks/useAsyncData.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { useFocusAfterRetry } from '../hooks/useFocusAfterRetry.js'
import { getLocationDirectory, peekLocationDirectory } from '../services/locationsService.js'
import { describeBranches } from '../utils/locations.js'
import './LocationsPage.css'

const INTRO =
  'Cada ciudad tiene su esencia, pero todas comparten nuestra pasión por el café. Encuentra tu Typica más cercano.'

function LocationsPage() {
  useDocumentTitle('Sucursales')
  const { status, data: countries, retrying, recovered, retry } = useAsyncData(
    getLocationDirectory,
    peekLocationDirectory,
  )
  // regionId null = «Todos los departamentos». Al cambiar de país se reinicia.
  const [selection, setSelection] = useState({ countryId: null, regionId: null })
  const directoryRef = useRef(null)
  useFocusAfterRetry(directoryRef, { status, recovered })

  const country = countries?.find((item) => item.id === selection.countryId) ?? countries?.[0]
  const region = country?.hasRegionFilter
    ? country.regions.find((item) => item.id === selection.regionId) ?? null
    : null
  const location = region ?? country
  const summary = location && describeBranches(location)

  return (
    <article className="locations-page" aria-labelledby="sucursales-titulo">
      <PageBanner
        image={PAGE_BANNERS.sucursales}
        title="Nuestras sucursales"
        titleId="sucursales-titulo"
        subtitle={INTRO}
        className="locations-page__banner"
      />

      <div ref={directoryRef} className="locations-page__directory container" tabIndex={-1}>
        {status === 'loading' && <MenuStatus status="loading" message="Cargando sucursales…" visible />}

        {status === 'error' && (
          <MenuStatus
            status="error"
            message="No pudimos cargar las sucursales. Inténtalo de nuevo en unos segundos."
            onRetry={retry}
            retrying={retrying}
          />
        )}

        {status === 'success' && !country && (
          <MenuStatus status="empty" message="Todavía no hay ubicaciones disponibles." />
        )}

        {country && (
          <div className="locations-page__layout">
            <LocationFilters
              countries={countries}
              country={country}
              region={region}
              onCountryChange={(id) => setSelection({ countryId: id, regionId: null })}
              onRegionChange={(id) => setSelection({ countryId: country.id, regionId: id || null })}
            />

            <section className="locations-page__results" aria-labelledby="sucursales-resultados">
              <header className="locations-page__place">
                <div className="locations-page__heading">
                  <MapPin className="locations-page__pin" strokeWidth={2.25} aria-hidden="true" />
                  <div>
                    <h2 id="sucursales-resultados">Sucursales en {location.name}</h2>
                    <p className="locations-page__summary" role="status">{summary}</p>
                  </div>
                </div>
                {location.image && (
                  <div className="locations-page__postcard">
                    <LocationPhoto image={location.image} sizes="11rem" decorative />
                  </div>
                )}
              </header>

              {location.branches.length > 0 ? (
                <BranchList branches={location.branches} label={`Sucursales en ${location.name}`} />
              ) : (
                <MenuStatus status="empty" message="Los detalles de las sucursales de esta ubicación están pendientes." />
              )}
            </section>
          </div>
        )}
      </div>
    </article>
  )
}

export default LocationsPage
