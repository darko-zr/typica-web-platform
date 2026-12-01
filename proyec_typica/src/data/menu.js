// Datos PROVISIONALES del menú de Typica, mientras no exista el backend.
//
// Los componentes NO leen este archivo: todo pasa por src/services/menuService.js,
// que más adelante obtendrá los mismos datos desde la API (GET /api/menu).
// La forma de cada objeto es la que espera la interfaz; si el backend responde
// con otra forma, se adapta en menuService.js (toCategory / toProduct), no aquí.
//
// Los productos de demostración viven aparte, en menuDemo.js.
//
// Pensado para el futuro panel administrativo de Santa Cruz: crear, editar,
// ordenar, activar/desactivar y marcar como agotado se hace cambiando estos
// datos (mañana, en la base de datos), nunca el JSX.
import { MENU_PHOTO_CREDITS } from './menuPhotoCredits.js'

const base = import.meta.env.BASE_URL

// Categorías del menú.
//   id        identificador único
//   name      nombre visible
//   slug      parte de la URL: /menu/<slug>
//   displayOrder  orden de aparición (de menor a mayor)
//   active    false = no se muestra (el futuro panel podrá ocultarla)
//   image     fotografía: { src, width, height, alt, position? }
//             position = object-position para el recorte (por defecto, centro)
//   icon      icono del marcador si un producto no tiene foto
//             'coffee' | 'tea' | 'iced-coffee' | 'breakfast' | 'sandwich' |
//             'pastry' | 'cake' | 'beer'
//   subcategories  [{ id, name }] en orden; los productos sin subcategoría van aparte
export const MENU_CATEGORIES = [
  {
    id: 'cafes',
    name: 'Cafés',
    slug: 'cafes',
    displayOrder: 1,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1cafe.webp`,
      width: 1440,
      height: 2157,
      alt: 'Cappuccino con arte latte junto a un rollo de canela sobre una mesa de madera',
      position: 'center 60%',
    },
    icon: 'coffee',
    subcategories: [
      { id: 'cafes-presurizados', name: 'Cafés presurizados' },
      // Subcategoría de DEMOSTRACIÓN: sus productos están en menuDemo.js.
      { id: 'metodos-de-filtrado', name: 'Métodos de filtrado' },
    ],
  },
  {
    id: 'infusiones-y-otros',
    name: 'Infusiones y otros',
    slug: 'infusiones-y-otros',
    displayOrder: 2,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1infusion.avif`,
      width: 1960,
      height: 1103,
      alt: 'Infusión servida desde una prensa francesa en una taza verde',
      position: '45% center',
    },
    icon: 'tea',
    subcategories: [],
  },
  {
    id: 'bebidas-frias',
    name: 'Bebidas frías',
    slug: 'bebidas-frias',
    displayOrder: 3,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1frappe.jpg`,
      width: 415,
      height: 739,
      alt: 'Dos frappés cremosos con canela y una pajilla',
      position: 'center 70%',
    },
    icon: 'iced-coffee',
    subcategories: [],
  },
  {
    id: 'desayunos',
    name: 'Desayunos',
    slug: 'desayunos',
    displayOrder: 4,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1desayuno.webp`,
      width: 1020,
      height: 1020,
      alt: 'Desayuno con huevos fritos, tocino, pan, croissant, jugo de naranja y café',
    },
    icon: 'breakfast',
    subcategories: [],
  },
  {
    id: 'sandwiches',
    name: 'Sándwiches',
    slug: 'sandwiches',
    displayOrder: 5,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1sandwiches.webp`,
      width: 1360,
      height: 1020,
      alt: 'Croissant relleno con huevos pochados, jamón, salsa y hojas verdes',
    },
    icon: 'sandwich',
    subcategories: [],
  },
  {
    id: 'empanadas-y-masitas',
    name: 'Empanadas y masitas',
    slug: 'empanadas-y-masitas',
    displayOrder: 6,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1empanadas.webp`,
      width: 854,
      height: 1020,
      alt: 'Dos empanadas en un plato junto a dos cafés con arte latte',
      position: 'center 65%',
    },
    icon: 'pastry',
    subcategories: [],
  },
  {
    id: 'postres',
    name: 'Postres',
    slug: 'postres',
    displayOrder: 7,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1postres.webp`,
      width: 600,
      height: 560,
      alt: 'Porción de cheesecake con salsa de maracuyá y una hoja de menta',
    },
    icon: 'cake',
    subcategories: [],
  },
  {
    id: 'cervezas-y-vinos',
    name: 'Cervezas y vinos',
    slug: 'cervezas-y-vinos',
    displayOrder: 8,
    active: true,
    image: {
      src: `${base}menu/categorias/typica1cervezas.webp`,
      width: 666,
      height: 807,
      alt: 'Botella de bebida de frutos rojos junto a un vaso con hielo',
    },
    icon: 'beer',
    subcategories: [],
  },
]

// Fotografías de producto.
//   ILUSTRATIVA: foto con licencia libre de un banco de imágenes (ver
//   menuPhotoCredits.js). NO es una foto del producto de Typica: la interfaz
//   lo aclara y muestra los créditos. Reemplazar por fotos reales del negocio.
export function illustrativePhoto(file, alt) {
  return {
    src: `${base}menu/productos/ilustrativas/${file}.webp`,
    width: 480,
    height: 480,
    alt,
    isIllustrative: true,
    credit: MENU_PHOTO_CREDITS[file] ?? null,
  }
}

//   PROPIA: foto de Typica (public/menu/productos/typica/), tomada de las
//   fotos del negocio. Origen por confirmar con el cliente antes de publicar.
export function typicaPhoto(file, alt) {
  return {
    src: `${base}menu/productos/typica/${file}.webp`,
    width: 480,
    height: 480,
    alt,
    isIllustrative: false,
    credit: null,
  }
}

// Productos REALES de Typica (nombres, descripciones y precios oficiales).
//   id             identificador único
//   categoryId     id de la categoría
//   subcategoryId  id de la subcategoría o null
//   name, description
//   price          número en bolivianos, o null si no está confirmado
//   image          { src, width, height, alt, isIllustrative, credit } o null
//   available      false = agotado (se muestra marcado y no se puede agregar)
//   active         false = no se muestra
//   seasonal       true = producto de temporada
//   displayOrder   orden dentro de su categoría (menor primero)
//   isDemo         true solo en los datos de demostración (menuDemo.js)
// Hoy todos los productos reales son cafés presurizados.
function espressoBarProduct(id, displayOrder, name, description, price, image) {
  return {
    id,
    categoryId: 'cafes',
    subcategoryId: 'cafes-presurizados',
    name,
    description,
    price,
    image,
    available: true,
    active: true,
    seasonal: false,
    displayOrder,
    isDemo: false,
  }
}

export const MENU_PRODUCTS = [
  espressoBarProduct('espresso', 1, 'Espresso', 'Gallinazo, nuestro blend de la casa.', 15,
    illustrativePhoto('espresso', 'Taza de espresso vista desde arriba')),
  espressoBarProduct('espresso-doble', 2, 'Espresso doble', 'Gallinazo, nuestro blend de la casa.', 17,
    illustrativePhoto('espresso-doble', 'Taza negra con café espresso')),
  espressoBarProduct('cappuccino', 3, 'Cappuccino', 'Espresso y leche texturizada.', 22,
    illustrativePhoto('cappuccino', 'Cappuccino con arte latte en taza blanca')),
  espressoBarProduct('macchiato', 4, 'Macchiato', 'Espresso manchado con una gota de leche texturizada.', 15,
    illustrativePhoto('macchiato', 'Macchiato en taza pequeña sobre una mesa de madera')),
  espressoBarProduct('espresso-americano', 5, 'Espresso americano', 'Doble shot de espresso diluido en agua.', 18,
    illustrativePhoto('espresso-americano', 'Taza de café americano rodeada de granos de café')),
  espressoBarProduct(
    'cortado',
    6,
    'Cortado',
    'Leche texturizada con la temperatura ideal para cortar el espresso.',
    18,
    illustrativePhoto('cortado', 'Cortado en vaso de vidrio con arte latte'),
  ),
  espressoBarProduct('latte', 7, 'Latte', 'Espresso con mayor cantidad de leche.', 25,
    illustrativePhoto('latte', 'Latte en taza blanca con espuma de leche')),
  espressoBarProduct('flat-white', 8, 'Flat White', 'Doble ristretto con leche texturizada.', 22,
    illustrativePhoto('flat-white', 'Flat white con arte latte en taza turquesa')),
]

// Slugs de categorías que existieron antes y ya no: redirigen a la categoría
// que las reemplaza, para no romper enlaces guardados o compartidos.
export const LEGACY_CATEGORY_SLUGS = {
  'cafes-frios': 'bebidas-frias',
  sodas: 'bebidas-frias',
  pasteleria: 'postres',
}
