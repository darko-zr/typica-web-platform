import { COMMERCE } from '../data/commerce.js'

// Lógica del carrito como funciones puras (sin React): el contexto solo las
// llama. Así las reglas (máximo por producto, agotados) viven en un único lugar.
//
// Cada línea del carrito: { id, name, price, image, isDemo, quantity }
// (una copia de los datos del producto al agregarlo; id = id del producto).

export const MAX_UNITS = COMMERCE.maxUnitsPerProduct

// ¿Se puede agregar este producto? Debe estar activo, disponible y tener precio.
export function canAddProduct(product) {
  return Boolean(product) && product.active !== false && product.available !== false &&
    typeof product.price === 'number' && Number.isFinite(product.price) && product.price >= 0
}

const clampQuantity = (quantity) => Math.min(Math.max(Math.trunc(quantity), 0), MAX_UNITS)

function toLine(product, quantity) {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    image: sanitizeImage(product.image),
    isDemo: product.isDemo === true,
    quantity,
  }
}

// Agrega `amount` unidades (acumulando lo que ya había, hasta MAX_UNITS).
export function addProduct(items, product, amount = 1) {
  if (!canAddProduct(product) || amount <= 0) return items
  const current = items.find((item) => item.id === product.id)
  const quantity = clampQuantity((current?.quantity ?? 0) + amount)
  if (current) {
    return current.quantity === quantity
      ? items
      : items.map((item) => (item.id === product.id ? { ...item, quantity } : item))
  }
  return [...items, toLine(product, quantity)]
}

// Fija la cantidad de una línea; 0 la elimina.
export function setQuantity(items, id, quantity) {
  const next = clampQuantity(quantity)
  if (next === 0) return items.filter((item) => item.id !== id)
  return items.map((item) => (item.id === id ? { ...item, quantity: next } : item))
}

export function removeProduct(items, id) {
  return items.filter((item) => item.id !== id)
}

// Totales: unidades y monto (solo de las líneas que se pueden pedir).
export function getTotals(items, isOrderable = () => true) {
  return items.reduce(
    (totals, item) => {
      totals.units += item.quantity
      if (isOrderable(item)) totals.amount += item.price * item.quantity
      return totals
    },
    { units: 0, amount: 0 },
  )
}

// Reconstruye la foto guardada solo con campos válidos (lo guardado en el
// navegador puede estar alterado: nunca se pasa tal cual a la interfaz).
function sanitizeImage(image) {
  if (!image || typeof image.src !== 'string' || !image.src) return null
  const size = (value) => (Number.isFinite(value) && value > 0 ? value : undefined)
  return {
    src: image.src,
    alt: typeof image.alt === 'string' ? image.alt : '',
    width: size(image.width),
    height: size(image.height),
  }
}

// Valida lo que se lee de localStorage: descarta líneas mal formadas o repetidas.
export function sanitizeItems(value) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  return value.flatMap((item) => {
    const valid =
      item && typeof item.id === 'string' && !seen.has(item.id) &&
      typeof item.name === 'string' &&
      typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0 &&
      Number.isInteger(item.quantity) && item.quantity > 0
    if (!valid) return []
    seen.add(item.id)
    return [{
      id: item.id,
      name: item.name,
      price: item.price,
      image: sanitizeImage(item.image),
      isDemo: item.isDemo === true,
      quantity: Math.min(item.quantity, MAX_UNITS),
    }]
  })
}
