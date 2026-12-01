import { useContext } from 'react'

import { CartContext } from '../context/CartContext.js'

// Acceso al carrito: { items, totals, maxUnits, getQuantity, canAdd, addItem,
// updateQuantity, removeItem, clearCart }. Requiere <CartProvider> (App.jsx).
export function useCart() {
  const cart = useContext(CartContext)
  if (!cart) throw new Error('useCart debe usarse dentro de <CartProvider>')
  return cart
}
