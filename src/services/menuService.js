import { LEGACY_CATEGORY_SLUGS, MENU_CATEGORIES, MENU_PRODUCTS } from '../data/menu.js'
import { DEMO_PRODUCTS } from '../data/menuDemo.js'

// Capa de acceso a los datos del menú. Es lo ÚNICO que conoce el origen de
// los datos: los componentes y páginas solo usan las funciones exportadas,
// que siempre devuelven promesas (como lo hará la API).
//
// Hoy los datos son provisionales y salen de src/data/. Para conectar el
// backend (Node.js + Express + MongoDB Atlas) bastará con reemplazar
// loadRawMenu() por la petición al endpoint público del menú (GET /api/menu,
// según el documento del proyecto) y ajustar toCategory() / toProduct() a la
// forma real de la respuesta, que aún debe acordarse con el responsable del
// backend. Ejemplo orientativo, NO activo:
//
//   const response = await fetch(`${import.meta.env.VITE_API_URL}/api/menu`)
//   if (!response.ok) throw new Error(`Menú no disponible (${response.status})`)
//   return response.json()
//
// React nunca se conecta directamente a MongoDB: siempre a través de la API.

async function loadRawMenu() {
  return {
    categories: MENU_CATEGORIES,
    products: [...MENU_PRODUCTS, ...DEMO_PRODUCTS],
  }
}

// Adaptadores: convierten lo que llega de la fuente de datos en la forma que
// usa la interfaz, con valores por defecto para los campos opcionales.
// El contrato de GET /api/menu todavía no está definido: aquí solo se toleran
// variantes habituales (por ejemplo _id de MongoDB, la imagen como URL suelta,
// el precio como texto numérico u «order» en lugar de «displayOrder»). Cuando
// el backend fije su respuesta, se ajustan estas dos funciones y nada más.
const idOf = (raw) => String(raw.id ?? raw._id ?? '')
const orderOf = (raw) => {
  const value = Number(raw.displayOrder ?? raw.order)
  return Number.isFinite(value) ? value : 0
}

function toImage(image) {
  if (typeof image === 'string') return image ? { src: image, alt: '' } : null
  return image?.src ? image : null
}

function toPrice(price) {
  const value = typeof price === 'string' && price.trim() ? Number(price) : price
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

function toCategory(raw) {
  return {
    id: idOf(raw),
    name: raw.name,
    description: raw.description ?? null,
    slug: raw.slug,
    displayOrder: orderOf(raw),
    active: raw.active !== false,
    image: toImage(raw.image),
    icon: raw.icon ?? null,
    subcategories: raw.subcategories ?? [],
  }
}

function toProduct(raw) {
  return {
    id: idOf(raw),
    categoryId: String(raw.categoryId ?? raw.category?.id ?? raw.category ?? ''),
    subcategoryId: raw.subcategoryId ?? null,
    name: raw.name,
    description: raw.description ?? null,
    price: toPrice(raw.price),
    image: toImage(raw.image),
    available: raw.available !== false,
    active: raw.active !== false,
    seasonal: raw.seasonal === true,
    displayOrder: orderOf(raw),
    isDemo: raw.isDemo === true,
  }
}

const byDisplayOrder = (a, b) => a.displayOrder - b.displayOrder

// El menú se carga una sola vez y se reutiliza al cambiar de categoría.
// Si la carga falla, se descarta para poder reintentar.
let menuPromise = null
// Menú ya cargado (undefined hasta que llega), para las funciones peek*.
let loadedMenu

function getMenu() {
  if (!menuPromise) {
    menuPromise = loadRawMenu()
      .then((raw) => ({
        categories: raw.categories
          .map(toCategory)
          .filter((category) => category.active)
          .sort(byDisplayOrder),
        // Orden estable: displayOrder y, a igualdad, el orden de los datos.
        products: raw.products
          .map(toProduct)
          .filter((product) => product.active && product.id)
          .sort(byDisplayOrder),
      }))
      .then((menu) => {
        loadedMenu = menu
        return menu
      })
      .catch((error) => {
        menuPromise = null
        throw error
      })
  }
  return menuPromise
}

// Categorías activas, en su orden de visualización.
export async function getCategories() {
  const { categories } = await getMenu()
  return categories
}

// Lo mismo, pero solo si el menú ya está cargado (si no, undefined).
export function peekCategories() {
  return loadedMenu?.categories
}

// Todos los productos activos (los usa el carrito para comprobar si un
// producto sigue disponible y con el mismo precio).
export async function getProducts() {
  const { products } = await getMenu()
  return products
}

export function peekProducts() {
  return loadedMenu?.products
}

// Productos de una categoría agrupados por subcategoría, en el orden de los
// datos. Los productos sin subcategoría van en un grupo sin título.
// Devuelve [{ id, title, products }], sin grupos vacíos.
function groupBySubcategory(category, products) {
  const sections = category.subcategories.map((subcategory) => ({
    id: subcategory.id,
    title: subcategory.name,
    products: products.filter((product) => product.subcategoryId === subcategory.id),
  }))

  const knownIds = new Set(category.subcategories.map((subcategory) => subcategory.id))
  sections.push({
    id: `${category.id}-otros`,
    title: null,
    products: products.filter((product) => !knownIds.has(product.subcategoryId)),
  })

  return sections.filter((section) => section.products.length > 0)
}

// Todo lo que necesita la página de una categoría:
// { category (o null si no existe), categories, sections, redirectTo }.
// redirectTo: slug nuevo si el slug pedido es el de una categoría antigua, o null.
export async function getCategoryView(slug) {
  return buildCategoryView(await getMenu(), slug)
}

// Lo mismo, pero solo si el menú ya está cargado (si no, undefined).
export function peekCategoryView(slug) {
  return loadedMenu ? buildCategoryView(loadedMenu, slug) : undefined
}

function buildCategoryView({ categories, products }, slug) {
  const category = categories.find((item) => item.slug === slug) ?? null
  const legacyTarget = category ? null : LEGACY_CATEGORY_SLUGS[slug]
  const redirectTo = categories.some((item) => item.slug === legacyTarget) ? legacyTarget : null

  return {
    category,
    categories,
    redirectTo,
    sections: category
      ? groupBySubcategory(
          category,
          products.filter((product) => product.categoryId === category.id),
        )
      : [],
  }
}
