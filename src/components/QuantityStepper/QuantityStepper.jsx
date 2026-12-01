import { Minus, Plus } from 'lucide-react'

import './QuantityStepper.css'

// Selector de cantidad − n +. Lo usan las tarjetas de producto y el carrito.
// name: nombre del producto (para los textos accesibles).
// canIncrease: false deja el «+» visible pero inactivo (máximo alcanzado o
// producto no disponible); sigue enfocable para no perder el foco del teclado.
// increaseRef: ref opcional del botón «+».
function QuantityStepper({ name, quantity, canIncrease, onDecrease, onIncrease, increaseRef }) {
  return (
    <div className="quantity-stepper" role="group" aria-label={`Cantidad de ${name}`}>
      <button
        type="button"
        className="quantity-stepper__step"
        aria-label={quantity === 1 ? `Quitar ${name} del carrito` : `Quitar una unidad de ${name}`}
        onClick={onDecrease}
      >
        <Minus aria-hidden="true" />
      </button>
      <output className="quantity-stepper__value" aria-live="polite">
        {quantity}
        <span className="visually-hidden"> en el carrito</span>
      </output>
      <button
        ref={increaseRef}
        type="button"
        className="quantity-stepper__step"
        aria-label={`Agregar una unidad de ${name}`}
        aria-disabled={!canIncrease || undefined}
        onClick={() => {
          if (canIncrease) onIncrease()
        }}
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
  )
}

export default QuantityStepper
