import { ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'

import { CART_PATH } from '../../data/navigation.js'
import { useCart } from '../../hooks/useCart.js'
import './CartLink.css'

// Acceso al carrito con el contador de unidades. compact: solo icono (barra móvil).
function CartLink({ compact = false, onClick }) {
  const { totals } = useCart()
  const count = totals.units
  const countLabel = count === 1 ? '1 unidad' : `${count} unidades`

  return (
    <Link
      to={CART_PATH}
      className={`cart-link ${compact ? 'cart-link--compact' : ''}`.trim()}
      aria-label={compact ? `Carrito${count > 0 ? `, ${countLabel}` : ''}` : undefined}
      onClick={onClick}
    >
      <span className="cart-link__icon-wrap">
        <ShoppingBag className="cart-link__icon" aria-hidden="true" />
        {compact && count > 0 && (
          <span className="cart-link__count" aria-hidden="true">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </span>
      {!compact && (
        <span>
          Carrito
          {count > 0 && <span className="visually-hidden">, {countLabel}</span>}
        </span>
      )}
      {!compact && count > 0 && (
        <span className="cart-link__count cart-link__count--inline" aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}

export default CartLink
