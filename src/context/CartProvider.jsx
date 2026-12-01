import { useCallback, useEffect, useMemo, useReducer } from 'react'

import { COMMERCE } from '../data/commerce.js'
import {
  MAX_UNITS,
  addProduct,
  canAddProduct,
  getTotals,
  removeProduct,
  sanitizeItems,
  setQuantity,
} from '../utils/cart.js'
import { CartContext } from './CartContext.js'

const STORAGE_KEY = COMMERCE.cartStorageKey

// localStorage puede no estar disponible (modo privado, permisos): el carrito
// sigue funcionando en memoria y simplemente no se conserva al recargar.
function readStoredItems() {
  try {
    return sanitizeItems(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]'))
  } catch {
    return []
  }
}

function reducer(items, action) {
  switch (action.type) {
    case 'add':
      return addProduct(items, action.product, action.amount)
    case 'set':
      return setQuantity(items, action.id, action.quantity)
    case 'remove':
      return removeProduct(items, action.id)
    case 'clear':
      return []
    case 'replace':
      return action.items
    default:
      return items
  }
}

// Carrito de DEMOSTRACIÓN para la sucursal de Santa Cruz: agrega, cambia
// cantidades (máximo MAX_UNITS por producto) y calcula totales en el navegador.
// No registra pedidos ni se comunica con ningún servidor.
function CartProvider({ children }) {
  const [items, dispatch] = useReducer(reducer, undefined, readStoredItems)

  // Guarda cada cambio para conservar el carrito al recargar la página.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Sin almacenamiento disponible: el carrito vive solo en memoria.
    }
  }, [items])

  // Mantiene sincronizadas varias pestañas abiertas del sitio.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === STORAGE_KEY) dispatch({ type: 'replace', items: readStoredItems() })
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const addItem = useCallback((product, amount = 1) => dispatch({ type: 'add', product, amount }), [])
  const updateQuantity = useCallback((id, quantity) => dispatch({ type: 'set', id, quantity }), [])
  const removeItem = useCallback((id) => dispatch({ type: 'remove', id }), [])
  const clearCart = useCallback(() => dispatch({ type: 'clear' }), [])

  const value = useMemo(() => {
    const quantities = new Map(items.map((item) => [item.id, item.quantity]))
    return {
      items,
      totals: getTotals(items),
      maxUnits: MAX_UNITS,
      getQuantity: (id) => quantities.get(id) ?? 0,
      canAdd: canAddProduct,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }
  }, [items, addItem, updateQuantity, removeItem, clearCart])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export default CartProvider
