import {
  BRANCH_FALLBACK_PHOTOS,
  LOCATION_BRANCHES,
  LOCATION_CITIES,
  LOCATION_COUNTRIES,
  LOCATION_REGIONS,
} from '../data/locations.js'
import { DEMO_BRANCHES } from '../data/locationsDemo.js'
import { isValidShift } from '../utils/openingHours.js'

// Punto de entrada para el catálogo. Al conectar la API, la carga remota y los
// adaptadores de la respuesta quedan aquí; las páginas reciben las mismas vistas.
// Ejemplo orientativo, NO activo (el contrato del backend aún no está definido):
//
//   const response = await fetch(`${import.meta.env.VITE_API_URL}/api/sucursales`)
//   if (!response.ok) throw new Error(`Sucursales no disponibles (${response.status})`)
//   return adaptApiResponse(await response.json())
async function loadRawLocations() {
  return {
    countries: LOCATION_COUNTRIES,
    regions: LOCATION_REGIONS,
    cities: LOCATION_CITIES,
    branches: LOCATION_BRANCHES,
    demoBranches: DEMO_BRANCHES,
    fallbackPhotos: BRANCH_FALLBACK_PHOTOS,
  }
}

const textOrNull = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const byDisplayOrder = (a, b) =>
  (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name, 'es')
const isActive = (item) => item.active !== false

function googleMapsUrl(value) {
  if (!textOrNull(value)) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

    const isGoogleMaps = url.hostname === 'maps.google.com' ||
      (/^(www\.)?google\.com(\.[a-z]{2})?$/.test(url.hostname) && /^\/maps(?:\/|$)/.test(url.pathname))
    const isMapsShortLink =
      (url.hostname === 'maps.app.goo.gl' && url.pathname !== '/') ||
      (url.hostname === 'goo.gl' && url.pathname.startsWith('/maps/'))
    return isGoogleMaps || isMapsShortLink ? url.href : null
  } catch {
    return null
  }
}

function digitsOrNull(value) {
  const digits = textOrNull(value)?.replace(/\D/g, '') ?? ''
  return /^[1-9]\d{6,14}$/.test(digits) ? digits : null
}

// Búsqueda de Google Maps con la dirección dada por el negocio (sin coordenadas
// ni identificadores inventados). Se añaden la ciudad y el país si la dirección
// no los incluye ya.
function addressSearchUrl(address, city) {
  if (!address) return null
  const text = address.toLocaleLowerCase('es')
  const extra = [city.name, city.country].filter(
    (part) => part && !text.includes(part.toLocaleLowerCase('es')),
  )
  const query = [address, ...extra].join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

function toBranch(raw, city, fallbackImage) {
  const { latitude, longitude } = raw
  // Solo 'complete' habilita enlaces; cualquier otro valor se trata como pendiente.
  const isPending = raw.dataStatus !== 'complete'
  const address = textOrNull(raw.address)
  const hasCoordinates =
    Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) && Math.abs(longitude) <= 180
  const directionsUrl = isPending
    ? null
    : googleMapsUrl(raw.googleMapsUrl) ??
      (hasCoordinates ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}` : null) ??
      addressSearchUrl(address, city)
  // Varios teléfonos (phones) o uno solo (phone, forma anterior); se descartan
  // los que no tienen un número válido.
  const phones = (Array.isArray(raw.phones) ? raw.phones : [raw.phone])
    .map((value) => ({ label: textOrNull(value), digits: digitsOrNull(value) }))
    .filter((phone) => phone.label && phone.digits)
    .map((phone) => ({ label: phone.label, url: `tel:+${phone.digits}` }))
  const whatsapp = isPending ? null : digitsOrNull(raw.whatsapp)
  const openingHours = Array.isArray(raw.openingHours) ? raw.openingHours.filter(isValidShift) : []
  const officialName = textOrNull(raw.name)
  const name = officialName ?? (isPending ? 'Sucursal por identificar' : `Sucursal en ${city.name}`)
  const ownImage = raw.image?.src
    ? { ...raw.image, alt: textOrNull(raw.image.alt) ?? `Fotografía de ${name}` }
    : null

  return {
    id: raw.id,
    cityId: city.id,
    city: city.name,
    countryId: city.countryId,
    country: city.country,
    regionId: city.regionId,
    region: city.region,
    timeZone: textOrNull(raw.timeZone) ?? city.timeZone,
    name,
    officialName,
    description: textOrNull(raw.description),
    slug: raw.slug ?? null,
    displayOrder: raw.displayOrder ?? 0,
    active: isActive(raw),
    acceptsOrders: typeof raw.acceptsOrders === 'boolean' ? raw.acceptsOrders : null,
    // Sin foto propia del local se usa, como recurso de demostración, una foto
    // de identidad de Typica (la de su ciudad u otra del mismo conjunto). Es
    // decorativa: no se presenta como fotografía de ese establecimiento.
    image: ownImage ?? fallbackImage ?? null,
    imageIsIllustrative: !ownImage && Boolean(fallbackImage),
    address,
    phones,
    whatsapp,
    whatsappUrl: whatsapp ? `https://wa.me/${whatsapp}` : null,
    openingHours: openingHours.length ? openingHours : null,
    directionsUrl,
    dataStatus: isPending ? 'pending' : 'complete',
    isPending,
    pendingNote: isPending ? textOrNull(raw.pendingNote) : null,
    isDemo: raw.isDemo === true,
  }
}

// Foto de respaldo de la sucursal número `index` de una ciudad: la de la ciudad
// y luego las de identidad, alternándolas para que las tarjetas no se repitan.
function fallbackPhotoFor(city, index, fallbackPhotos) {
  const pool = [city.image, ...(fallbackPhotos ?? [])].filter((photo) => photo?.src)
  return pool.length ? pool[index % pool.length] : null
}

function buildLocations(raw) {
  const countries = raw.countries.filter(isActive)
  const countriesById = new Map(countries.map((country) => [country.id, country]))
  const regionsById = new Map(raw.regions.map((region) => [region.id, region]))
  const cities = raw.cities
    .filter((city) => {
      const region = regionsById.get(city.regionId)
      return isActive(city) && countriesById.has(city.countryId) &&
        (!city.regionId || (region?.countryId === city.countryId && isActive(region)))
    })
    .map((city) => ({
      ...city,
      country: countriesById.get(city.countryId).name,
      region: regionsById.get(city.regionId)?.name ?? null,
    }))
    .sort(byDisplayOrder)
  const citiesById = new Map(cities.map((city) => [city.id, city]))
  const cityOrder = new Map(cities.map((city, index) => [city.id, index]))
  // Orden: ciudad (según su displayOrder) y, dentro de ella, la sucursal.
  const byCityThenOrder = (a, b) =>
    cityOrder.get(a.cityId) - cityOrder.get(b.cityId) || byDisplayOrder(a, b)
  const normalizeBranches = (records) => {
    const active = records
      .filter((branch) => isActive(branch) && citiesById.has(branch.cityId))
      .map((branch) => ({ ...branch, name: textOrNull(branch.name) ?? '' }))
      .sort(byCityThenOrder)
    const seenPerCity = new Map()
    return active.map((branch) => {
      const city = citiesById.get(branch.cityId)
      const index = seenPerCity.get(city.id) ?? 0
      seenPerCity.set(city.id, index + 1)
      return toBranch(branch, city, fallbackPhotoFor(city, index, raw.fallbackPhotos))
    })
  }

  const registered = normalizeBranches(raw.branches)
  const countriesWithBranches = new Set(registered.map((branch) => branch.countryId))
  const demos = normalizeBranches(raw.demoBranches ?? [])
    .filter((branch) => !countriesWithBranches.has(branch.countryId))
  const branches = [...registered, ...demos].sort(byCityThenOrder)
  const confirmed = registered.filter((branch) => !branch.isPending)
  // Sucursales declaradas (completas + pendientes); las de demostración no cuentan.
  const countBranches = (list) => list.filter((branch) => !branch.isDemo).length
  const countPending = (list) => list.filter((branch) => !branch.isDemo && branch.isPending).length

  const directory = countries.map((country) => {
    const countryBranches = branches.filter((branch) => branch.countryId === country.id)
    const countryCities = cities.filter((city) => city.countryId === country.id)
    const regions = raw.regions
      .filter((region) => region.countryId === country.id && isActive(region))
      .map((region) => {
        const regionBranches = countryBranches.filter((branch) => branch.regionId === region.id)
        return {
          ...region,
          branches: regionBranches,
          branchCount: countBranches(regionBranches),
          pendingCount: countPending(regionBranches),
          image: countryCities.find((city) => city.regionId === region.id && city.image)?.image,
        }
      })
      .filter((region) => region.showWhenEmpty !== false || region.branchCount > 0)

    // «Todos los departamentos» (el país sin filtro) lista todas sus sucursales,
    // también las de departamentos que aún no aparecen en el selector.
    const hasRegionFilter = country.filterByRegion === true && regions.length > 0

    return {
      ...country,
      hasRegionFilter,
      regions,
      branches: countryBranches,
      cityNames: countryCities.map((city) => city.name),
      branchCount: countBranches(countryBranches),
      pendingCount: countPending(countryBranches),
      image: countryCities.find((city) => city.image)?.image,
    }
  })

  return {
    directory,
    branches,
    cities: cities.map((city) => ({
      ...city,
      branchCount: countBranches(registered.filter((branch) => branch.cityId === city.id)),
    })),
    contactBranches: confirmed.map((branch) => ({
      id: branch.id,
      name: branch.officialName ? `${branch.city} · ${branch.name}` : branch.name,
    })),
  }
}

let locationsPromise
let loadedLocations

function getLocations() {
  if (!locationsPromise) {
    locationsPromise = loadRawLocations()
      .then(buildLocations)
      .then((locations) => {
        loadedLocations = locations
        return locations
      })
      .catch((error) => {
        locationsPromise = undefined
        throw error
      })
  }
  return locationsPromise
}

export async function getLocationDirectory() {
  return (await getLocations()).directory
}

export function peekLocationDirectory() {
  return loadedLocations?.directory
}

export async function getContactBranches() {
  return (await getLocations()).contactBranches
}

export function peekContactBranches() {
  return loadedLocations?.contactBranches
}

// Una sucursal por su id (o null). La usa el carrito para mostrar la sucursal
// comercial de Santa Cruz sin repetir sus datos.
export async function getBranch(id) {
  return (await getLocations()).branches.find((branch) => branch.id === id) ?? null
}

export function peekBranch(id) {
  return loadedLocations?.branches.find((branch) => branch.id === id) ?? null
}

export async function getCityView(slug) {
  return buildCityView(await getLocations(), slug)
}

export function peekCityView(slug) {
  return loadedLocations ? buildCityView(loadedLocations, slug) : undefined
}

function buildCityView({ cities, branches }, slug) {
  const city = cities.find((item) => item.slug === slug) ?? null
  return {
    city,
    cities,
    branches: city ? branches.filter((branch) => branch.cityId === city.id) : [],
  }
}
