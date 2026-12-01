import { LOCATION_CITIES } from './locations.js'

// Textos y datos de las secciones de la página de inicio.

// Sección "Nuestro menú": lleva a la página de categorías (/menu).
export const MENU_INTRO = {
  title: 'Nuestro menú',
  text: 'Desde un espresso perfecto hasta ese antojo dulce que alegra tu tarde. Descubre todo lo que preparamos para ti.',
  buttonLabel: 'Ver menú completo',
  to: '/menu',
  // Categorías que se muestran como fotos (por slug, en este orden).
  featuredSlugs: ['cafes', 'desayunos', 'postres'],
}

// Horarios de atención (confirmados por el negocio).
export const OPENING_HOURS = [
  { days: 'Lun - Sáb', hours: '7:00 - 22:00' },
  { days: 'Dom', hours: '8:00 - 21:00' },
]

// Redes que muestra la cuadrícula informativa, en este orden.
export const INFO_GRID_NETWORKS = ['facebook', 'instagram', 'youtube']

// Fotos de la cuadrícula informativa (cuadros 2, 3, 5 y 8): fotos de Typica en
// distintas ciudades, para no repetir las de la galería que va justo encima.
// Si la ciudad o su foto faltan, la celda queda como un bloque café (sin error).
const cityPhoto = (id) => LOCATION_CITIES.find((city) => city.id === id)?.image ?? null

export const INFO_GRID_PHOTOS = {
  second: cityPhoto('la-paz'),
  third: cityPhoto('cochabamba'),
  fifth: cityPhoto('oruro'),
  eighth: cityPhoto('sucre'),
}
