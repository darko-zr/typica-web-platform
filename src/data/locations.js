// Ciudades donde Typica tiene presencia (confirmadas por el negocio).
//
// Forma PROVISIONAL del frontend, pensada para que más adelante lleguen desde
// la API (y se administren desde el panel). No es el contrato definitivo del
// backend: los nombres de los campos se ajustarán en src/services/locationsService.js.
//
//   id            identificador único
//   name          nombre visible de la ciudad
//   slug          parte de la URL: /sucursales/:slug
//   countryId     ID del país
//   regionId      ID del departamento o región; puede ser null
//   image         { src, srcSet?, width, height, alt, position? } o null
//                 (sin foto se muestra un marcador provisional)
//   displayOrder  orden en la página (menor primero)
//   active        false oculta la ciudad sin borrarla
//   timeZone      zona horaria IANA, para calcular si una sucursal está abierta
//
// La cantidad de sucursales NO se escribe aquí: se calcula a partir de las
// sucursales activas de cada ciudad.

import { TYPICA_PHOTOS } from './gallery.js'

const base = import.meta.env.BASE_URL
const folder = `${base}sucursales/ciudades`

// Países. filterByRegion: true muestra el selector de departamentos (con la
// opción «Todos los departamentos»); sin él, se listan todas sus sucursales.
// Departamentos (LOCATION_REGIONS): showWhenEmpty: false los oculta mientras no
// tengan sucursales confirmadas.
export const LOCATION_COUNTRIES = [
  { id: 'bolivia', name: 'Bolivia', code: 'BO', filterByRegion: true },
  { id: 'paraguay', name: 'Paraguay', code: 'PY' },
  { id: 'brasil', name: 'Brasil', code: 'BR' },
]

export const LOCATION_REGIONS = [
  { id: 'la-paz', countryId: 'bolivia', name: 'La Paz' },
  { id: 'cochabamba', countryId: 'bolivia', name: 'Cochabamba' },
  { id: 'santa-cruz', countryId: 'bolivia', name: 'Santa Cruz' },
  { id: 'oruro', countryId: 'bolivia', name: 'Oruro' },
  { id: 'chuquisaca', countryId: 'bolivia', name: 'Chuquisaca', showWhenEmpty: false },
]

// Foto con dos tamaños (WebP de 800 px y uno mayor) para que el navegador
// descargue solo lo necesario.
function cityPhoto(name, largeWidth, cityName, position) {
  return {
    src: `${folder}/${name}-800.webp`,
    srcSet: `${folder}/${name}-800.webp 800w, ${folder}/${name}-${largeWidth}.webp ${largeWidth}w`,
    width: 800,
    height: 800,
    alt: `Fotografía de Typica en ${cityName}`,
    position,
  }
}

// Foto de un solo tamaño (el original ya es pequeño).
function singlePhoto(file, size, cityName, position) {
  return {
    src: `${folder}/${file}`,
    width: size,
    height: size,
    alt: `Fotografía de Typica en ${cityName}`,
    position,
  }
}

export const LOCATION_CITIES = [
  {
    id: 'la-paz',
    name: 'La Paz',
    slug: 'la-paz',
    countryId: 'bolivia',
    regionId: 'la-paz',
    image: cityPhoto('typica1lapaz', 1600, 'La Paz', 'center 40%'),
    displayOrder: 1,
    active: true,
    timeZone: 'America/La_Paz',
  },
  {
    id: 'cochabamba',
    name: 'Cochabamba',
    slug: 'cochabamba',
    countryId: 'bolivia',
    regionId: 'cochabamba',
    image: cityPhoto('typica1cocha', 1600, 'Cochabamba', 'center 35%'),
    displayOrder: 2,
    active: true,
    timeZone: 'America/La_Paz',
  },
  {
    id: 'santa-cruz',
    name: 'Santa Cruz',
    slug: 'santa-cruz',
    countryId: 'bolivia',
    regionId: 'santa-cruz',
    image: singlePhoto('typica1scz.avif', 576, 'Santa Cruz', 'center 60%'),
    displayOrder: 3,
    active: true,
    timeZone: 'America/La_Paz',
  },
  {
    id: 'oruro',
    name: 'Oruro',
    slug: 'oruro',
    countryId: 'bolivia',
    regionId: 'oruro',
    image: cityPhoto('typica1oruro', 1600, 'Oruro', 'center 45%'),
    displayOrder: 4,
    active: true,
    timeZone: 'America/La_Paz',
  },
  {
    id: 'sucre',
    name: 'Sucre',
    slug: 'sucre',
    countryId: 'bolivia',
    regionId: 'chuquisaca',
    image: cityPhoto('typica1sucre', 1063, 'Sucre', 'center 55%'),
    displayOrder: 5,
    active: true,
    timeZone: 'America/La_Paz',
  },
  {
    id: 'asuncion',
    name: 'Asunción',
    slug: 'asuncion',
    countryId: 'paraguay',
    image: cityPhoto('typica1paraguay', 1600, 'Asunción', 'center 40%'),
    displayOrder: 6,
    active: true,
    timeZone: 'America/Asuncion',
  },
  {
    id: 'florianopolis',
    name: 'Florianópolis',
    slug: 'florianopolis',
    countryId: 'brasil',
    image: singlePhoto('typica1brasil.avif', 609, 'Florianópolis', 'center 45%'),
    displayOrder: 7,
    active: true,
    timeZone: 'America/Sao_Paulo',
  },
]

// Fotos de identidad de Typica (interiores) que la tarjeta usa como recurso
// visual de DEMOSTRACIÓN mientras una sucursal no tenga foto propia: primero la
// foto de su ciudad y luego estas, alternándolas. Se muestran como imagen
// decorativa, sin presentarlas como fotografía de ese establecimiento.
export const BRANCH_FALLBACK_PHOTOS = [
  TYPICA_PHOTOS.lugar1,
  TYPICA_PHOTOS.lugar2,
  TYPICA_PHOTOS.lugar3,
  TYPICA_PHOTOS.mesa1,
]

// ---------------------------------------------------------------------------
// Establecimientos: datos INFORMATIVOS proporcionados por el negocio.
// Los datos comerciales de Santa Cruz (pedidos, carrito, WhatsApp de pedidos)
// NO van aquí: están en src/data/commerce.js.
//
// Forma PROVISIONAL de cada sucursal (la que editará el futuro panel):
//   id             identificador único
//   cityId         ciudad; de ella salen el departamento (regionId) y el país
//   name           nombre de la sucursal, o null si el negocio aún no lo dio
//   address        dirección completa tal como la dio el negocio, o null
//   image          { src, srcSet?, width, height, alt, position? } — foto del
//                  local (public/sucursales/establecimientos/) o null
//   openingHours   [{ days: [1, 2, 3, 4, 5, 6], opens: '07:30', closes: '22:00' }]
//                  days: 0 = domingo … 6 = sábado; un turno por grupo de días.
//                  Si closes ≤ opens, cierra pasada la medianoche.
//   phones         teléfonos tal como se muestran ([] o null si no hay)
//   whatsapp       WhatsApp con código de país, o null. No copiar el de otra
//                  sucursal ni el de contacto general.
//   googleMapsUrl  enlace oficial de Google Maps, o null. Sin él, la tarjeta
//                  genera una búsqueda de Google Maps con la dirección.
//
// Teléfonos, WhatsApp y enlaces de Google Maps: tomados de las páginas de cada
// local en https://www.typica.com.bo/locales (consultadas el 2026-11-30).
// Cuando el sitio repite en otra sucursal el WhatsApp de San Miguel
// (+591 75698074: España, Junín y Asunción), NO se asigna: queda por confirmar.
//   latitude, longitude  números o null (no inventar coordenadas)
//   displayOrder   orden dentro de su ciudad (menor primero)
//   active         false la oculta sin borrarla
//   dataStatus     'complete': datos dados por el negocio.
//                  'pending':  pendiente de confirmación; se muestra marcada y
//                  sin enlaces de ubicación ni de WhatsApp.
//   pendingNote    motivo visible del estado pendiente
// ---------------------------------------------------------------------------

const MON_SAT = [1, 2, 3, 4, 5, 6]
const MON_SUN = [0, 1, 2, 3, 4, 5, 6]
const SUNDAY = [0]
const shift = (days, opens, closes) => ({ days, opens, closes })

function branch(id, cityId, displayOrder, name, address, openingHours, extra = {}) {
  return {
    id,
    cityId,
    name,
    address,
    image: null,
    openingHours,
    phones: null,
    whatsapp: null,
    googleMapsUrl: null,
    latitude: null,
    longitude: null,
    displayOrder,
    active: true,
    dataStatus: 'complete',
    ...extra,
  }
}

const maps = (code) => `https://maps.app.goo.gl/${code}`

export const LOCATION_BRANCHES = [
  // La Paz (8)
  branch('la-paz-san-miguel', 'la-paz', 1, 'San Miguel',
    'Calle Enrique Peñaranda, Bloque L-35 #1075',
    [shift(MON_SAT, '07:30', '22:00')],
    { phones: ['+591 22795764', '+591 75698074'], whatsapp: '+591 75698074', googleMapsUrl: maps('VSD5HvWtjA96MnCc6') }),
  branch('la-paz-miraflores', 'la-paz', 2, 'Miraflores',
    'Av. Saavedra, Edificio Bella Flor N.º 2025, entre Plaza Triangular y Villalobos',
    [shift(MON_SUN, '07:30', '22:00')],
    { phones: ['+591 69881896'], whatsapp: '+591 69881896', googleMapsUrl: maps('qVm43YFJXj35ZS2o7') }),
  branch('la-paz-sopocachi', 'la-paz', 3, 'Sopocachi',
    'Av. 6 de Agosto, entre Pedro Salazar y Pinilla #2584',
    [shift(MON_SUN, '07:30', '22:00')],
    // ⚠ '+591 2433974' se copia tal como aparece en el sitio (parece faltarle un dígito).
    { phones: ['+591 2433974', '+591 76771792'], whatsapp: '+591 76771792', googleMapsUrl: maps('BjKfKkTGnn1WX3xt8') }),
  branch('la-paz-plaza-21-mall', 'la-paz', 4, 'Plaza 21 Mall',
    'Calle 21 de Calacoto, esquina Pasaje Cordero, Edificio Sol Sur, Zona San Miguel',
    [shift(MON_SAT, '08:00', '22:00')],
    { phones: ['+591 61010068'], whatsapp: '+591 61010068', googleMapsUrl: maps('CWpDiahQyr59wQZ2A') }),
  branch('la-paz-centro', 'la-paz', 5, 'Centro',
    'Calle Batallón Colorados, Edificio Tres Cruces #40',
    [shift(MON_SUN, '07:30', '22:00')],
    { phones: ['+591 64293340'], whatsapp: '+591 64293340', googleMapsUrl: maps('jwnkDTdu79kepDJP7') }),
  // ⚠ PENDIENTE: falta confirmar el nombre y la dirección es la misma que la de
  // Achumani. (El sitio typica.com.bo la publica como «Obrajes», con su propio
  // enlace de Maps y teléfono +591 70610827; se activará cuando el negocio lo confirme.)
  branch('la-paz-por-identificar', 'la-paz', 6, null,
    'Av. Ormachea, esquina Calle 8, Plaza de la Iglesia de La Exaltación #5390',
    [shift(MON_SUN, '07:30', '22:00')],
    {
      dataStatus: 'pending',
      pendingNote: 'Nombre y dirección por confirmar: la dirección coincide con la de Achumani.',
    }),
  branch('la-paz-satelite', 'la-paz', 7, 'Satélite',
    'Ciudad Satélite, Plan 482, Calle 20, José Fernán Caballero #1/09',
    [shift(MON_SAT, '08:00', '22:00')],
    { phones: ['+591 71918881'], whatsapp: '+591 71918881', googleMapsUrl: maps('iQ2umzaKhcoL4e7o7') }),
  branch('la-paz-achumani', 'la-paz', 8, 'Achumani',
    'Av. Ormachea, esquina Calle 8, Plaza de la Iglesia de La Exaltación #5390',
    [shift(MON_SUN, '07:30', '22:00')],
    { phones: ['+591 22711953', '+591 62331809'], whatsapp: '+591 62331809', googleMapsUrl: maps('hT829jjeQGBzHxWk6') }),

  // Cochabamba (2)
  branch('cochabamba-espana', 'cochabamba', 1, 'España',
    'El Prado, Calle España, entre calles La Paz y Reza #661',
    [shift(MON_SAT, '07:30', '22:00')],
    { phones: ['+591 62991107'], googleMapsUrl: maps('REoJeaqGr6PP8t376') }),
  branch('cochabamba-fidel-anze', 'cochabamba', 2, 'Fidel Anze',
    'Calle Fidel Anze, entre calles Melchor Urquidi y José Quezada',
    [shift(MON_SAT, '07:30', '22:00')],
    { phones: ['+591 69240193'], whatsapp: '+591 69240193', googleMapsUrl: maps('PQbmzJUtHqHFzmLj8') }),

  // Santa Cruz (1): la única con funciones comerciales (ver src/data/commerce.js).
  // Su WhatsApp aquí es informativo; para pedidos se usará el que confirme el negocio.
  branch('santa-cruz', 'santa-cruz', 1, 'Santa Cruz',
    'Av. San Martín, entre segundo y tercer anillo, Calle 8 (Oeste), La Plata #8',
    [shift(MON_SAT, '07:00', '22:00'), shift(SUNDAY, '08:00', '21:00')],
    { phones: ['+591 62500040'], whatsapp: '+591 62500040', googleMapsUrl: maps('ZEooSkRQ5NtAB6Sy9') }),

  // Oruro (2)
  branch('oruro-soria-galvarro', 'oruro', 1, 'Soria Galvarro',
    'Zona Central, Calle Soria Galvarro, esquina Cochabamba N.º 5678',
    [shift(MON_SAT, '08:30', '21:30')],
    { phones: ['+591 55280422', '+591 77158700'], whatsapp: '+591 77158700', googleMapsUrl: maps('BfZ17SVjQVWqLY6M6') }),
  branch('oruro-junin', 'oruro', 2, 'Junín',
    'Calle Junín, entre Presidente Montes y Washington',
    [shift(MON_SAT, '07:30', '22:00')],
    { phones: ['+591 77911669'], googleMapsUrl: maps('mitsvAD6RJmrR93K8') }),

  // Sucre (1)
  branch('sucre-azurduy', 'sucre', 1, 'Azurduy',
    'Calle Azurduy, entre calles Bolívar y Avaroa #118',
    [shift(MON_SAT, '07:30', '22:00')],
    { phones: ['+591 75222273'], whatsapp: '+591 75222273', googleMapsUrl: maps('WbqJwJFBfdnBULS3A') }),

  // Paraguay (1): el sitio le asigna los números de San Miguel; quedan por confirmar.
  branch('asuncion', 'asuncion', 1, 'Asunción',
    'Agustín Pío Barrios #1333c, Asunción, Paraguay',
    [shift(MON_SAT, '07:30', '21:00')],
    { googleMapsUrl: maps('k1FazGmApNmpXXgn8') }),

  // Brasil (1). El sitio muestra el teléfono sin código de país ('48 9 8824 2241').
  branch('florianopolis', 'florianopolis', 1, 'Florianópolis',
    'Rua Juvêncio Costa 98, Florianópolis, Santa Catarina, Brasil',
    [shift(MON_SAT, '09:00', '19:00')],
    { phones: ['+55 48 98824-2241'], whatsapp: '+55 48 8803-6270', googleMapsUrl: maps('od9zjVyaL7ha95Xe7') }),
]
