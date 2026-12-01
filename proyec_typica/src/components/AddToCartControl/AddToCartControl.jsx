import { ShoppingBag } from 'lucide-react'
import { useEffect, useRef } from 'react'

import QuantityStepper from '../QuantityStepper/QuantityStepper.jsx'
import { useCart } from '../../hooks/useCart.js'
import './AddToCartControl.css'

// Agregar un producto al carrito de demostración.
// Sin unidades: botón «Agregar». Con unidades: selector − cantidad +.
// Respeta el máximo por producto y no permite agregar agotados ni productos
// sin precio. Al cambiar de botón a selector (o al revés) el foco del teclado
// pasa al control nuevo, para no perderse.
function AddToCartControl({ product }) {
  const { getQuantity, addItem, updateQuantity, canAdd, maxUnits } = useCart()
  const quantity = getQuantity(product.id)
  const addRef = useRef(null)
  const plusRef = useRef(null)
  const focusNext = useRef(null)

  useEffect(() => {
    if (!focusNext.current) return
    const target = focusNext.current === 'stepper' ? plusRef.current : addRef.current
    focusNext.current = null
    target?.focus()
  })

  if (!product.available) {
    return (
      <button type="button" className="add-to-cart__button" disabled>
        Agotado
      </button>
    )
  }

  if (!canAdd(product)) {
    return (
      <button type="button" className="add-to-cart__button" disabled>
        Precio por confirmar
      </button>
    )
  }

  if (quantity === 0) {
    return (
      <button
        ref={addRef}
        type="button"
        className="add-to-cart__button add-to-cart__button--add"
        onClick={() => {
          focusNext.current = 'stepper'
          addItem(product)
        }}
      >
        <ShoppingBag aria-hidden="true" />
        Agregar
        <span className="visually-hidden"> {product.name} al carrito</span>
      </button>
    )
  }

  const atMax = quantity >= maxUnits

  return (
    <div className="add-to-cart">
      <QuantityStepper
        name={product.name}
        quantity={quantity}
        canIncrease={!atMax}
        increaseRef={plusRef}
        onDecrease={() => {
          if (quantity === 1) focusNext.current = 'add'
          updateQuantity(product.id, quantity - 1)
        }}
        onIncrease={() => addItem(product)}
      />
      {atMax && (
        <p className="add-to-cart__limit" role="status">
          Máximo {maxUnits} unidades
        </p>
      )}
    </div>
  )
}

export default AddToCartControl
