import { ArrowLeft, Clock, MapPin, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import MenuMedia from '../components/MenuMedia/MenuMedia.jsx'
import QuantityStepper from '../components/QuantityStepper/QuantityStepper.jsx'
import { COMMERCE } from '../data/commerce.js'
import { MASCOTS } from '../data/media.js'
import { useAsyncData } from '../hooks/useAsyncData.js'
import { useCart } from '../hooks/useCart.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { getBranch, peekBranch } from '../services/locationsService.js'
import { getProducts, peekProducts } from '../services/menuService.js'
import { formatOpeningHours } from '../utils/openingHours.js'
import { formatPrice } from '../utils/price.js'
import './CartPage.css'

// Sucursal que vende (Santa Cruz), leída desde el catálogo de sucursales.
const loadSalesBranch = () => getBranch(COMMERCE.branchId)
const peekSalesBranch = () => peekBranch(COMMERCE.branchId) ?? undefined

const unitsLabel = (units) => (units === 1 ? '1 unidad' : `${units} unidades`)

// Página /carrito — DEMOSTRACIÓN. Permite revisar el pedido, cambiar
// cantidades, eliminar productos y ver el total, pero no registra pedidos ni
// envía mensajes. Los precios y la disponibilidad se comprueban con el menú
// actual (menuService): si un producto se agotó o ya no existe, no suma al total.
function CartPage() {
  useDocumentTitle('Carrito')
  const { items, maxUnits, updateQuantity, removeItem, clearCart } = useCart()
  const { status: menuStatus, data: products } = useAsyncData(getProducts, peekProducts)
  const { data: branch } = useAsyncData(loadSalesBranch, peekSalesBranch)
  const [demoConfirmed, setDemoConfirmed] = useState(false)
  // Foco tras quitar una línea: el botón «Eliminar» de la línea que ocupa su
  // lugar (o la anterior); si el carrito queda vacío, el enlace «Ver el menú».
  const listRef = useRef(null)
  const emptyLinkRef = useRef(null)
  const focusAfterRemoval = useRef(null)

  useEffect(() => {
    if (focusAfterRemoval.current === null) return
    const index = focusAfterRemoval.current
    focusAfterRemoval.current = null
    const buttons = listRef.current?.querySelectorAll('.cart-line__remove') ?? []
    const target = buttons[Math.min(index, buttons.length - 1)] ?? emptyLinkRef.current
    target?.focus()
  })

  const removeLine = (id, index) => {
    focusAfterRemoval.current = index
    removeItem(id)
  }

  // Hasta comprobar las líneas con el menú actual no se puede aumentar ni
  // confirmar (un producto guardado pudo agotarse o dejar de existir).
  const verified = menuStatus === 'success'
  const productsById = new Map((products ?? []).map((product) => [product.id, product]))
  const lines = items.map((item) => {
    const current = productsById.get(item.id)
    const orderable = !verified ||
      Boolean(current && current.available && typeof current.price === 'number')
    const price = current && typeof current.price === 'number' ? current.price : item.price
    return { ...item, price, orderable, subtotal: price * item.quantity }
  })
  const orderableLines = lines.filter((line) => line.orderable)
  const totalUnits = orderableLines.reduce((sum, line) => sum + line.quantity, 0)
  const unavailableUnits = lines.reduce((sum, line) => sum + (line.orderable ? 0 : line.quantity), 0)
  const totalAmount = orderableLines.reduce((sum, line) => sum + line.subtotal, 0)
  const hours = formatOpeningHours(branch?.openingHours)

  return (
    <article className="cart-page" aria-labelledby="carrito-titulo">
      <div className="cart-page__top container">
        <Link to="/menu" className="cart-page__back">
          <ArrowLeft className="cart-page__back-icon" aria-hidden="true" />
          Seguir comprando
        </Link>
      </div>

      <div className="cart-page__body container">
        <header className="cart-page__header">
          <h1 id="carrito-titulo" className="cart-page__title">Tu carrito</h1>
          <p className="cart-page__subtitle">Pedidos para la sucursal de Santa Cruz.</p>
        </header>

        {items.length === 0 ? (
          <div className="cart-page__empty">
            <img
              src={MASCOTS.bolsaCafe.src}
              width={MASCOTS.bolsaCafe.width}
              height={MASCOTS.bolsaCafe.height}
              alt=""
              className="cart-page__mascot"
            />
            <h2 className="cart-page__empty-title">Tu carrito está vacío</h2>
            <p>Explora el menú y agrega tus favoritos.</p>
            <Link ref={emptyLinkRef} to="/menu" className="button button--primary">Ver el menú</Link>
          </div>
        ) : (
          <div className="cart-page__layout">
            <section className="cart-page__items" aria-labelledby="carrito-productos">
              <h2 id="carrito-productos" className="visually-hidden">Productos en el carrito</h2>

              <ul ref={listRef} className="cart-lines" role="list">
                {lines.map((line, index) => {
                  const atMax = line.quantity >= maxUnits
                  const canIncrease = verified && line.orderable && !atMax
                  return (
                    <li key={line.id} className={`cart-line${line.orderable ? '' : ' cart-line--unavailable'}`}>
                      <div className="cart-line__photo">
                        <MenuMedia image={line.image} shape="circle" subtle decorative />
                      </div>

                      <div className="cart-line__info">
                        <h3 className="cart-line__name">{line.name}</h3>
                        <p className="cart-line__unit">{formatPrice(line.price)} c/u</p>
                        {!line.orderable && (
                          <p className="cart-line__tags">
                            {!line.orderable && (
                              <span className="cart-line__tag cart-line__tag--unavailable">No disponible</span>
                            )}
                          </p>
                        )}
                      </div>

                      <div className="cart-line__controls">
                        <QuantityStepper
                          name={line.name}
                          quantity={line.quantity}
                          canIncrease={canIncrease}
                          onDecrease={() => {
                            if (line.quantity === 1) removeLine(line.id, index)
                            else updateQuantity(line.id, line.quantity - 1)
                          }}
                          onIncrease={() => updateQuantity(line.id, line.quantity + 1)}
                        />
                        {atMax && <p className="cart-line__limit">Máximo {maxUnits} unidades</p>}
                      </div>

                      <p className="cart-line__subtotal">
                        <span className="visually-hidden">Subtotal: </span>
                        {line.orderable ? formatPrice(line.subtotal) : '—'}
                      </p>

                      <button
                        type="button"
                        className="cart-line__remove"
                        onClick={() => removeLine(line.id, index)}
                      >
                        <Trash2 aria-hidden="true" />
                        Eliminar<span className="visually-hidden"> {line.name}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              <button
                type="button"
                className="cart-page__clear"
                onClick={() => {
                  focusAfterRemoval.current = 0
                  clearCart()
                }}
              >
                Vaciar carrito
              </button>
            </section>

            <aside className="cart-summary" aria-labelledby="carrito-resumen">
              <h2 id="carrito-resumen" className="cart-summary__title">Resumen</h2>

              <dl className="cart-summary__rows">
                <div className="cart-summary__row">
                  <dt>Unidades a pedir</dt>
                  <dd>{unitsLabel(totalUnits)}</dd>
                </div>
                {unavailableUnits > 0 && (
                  <div className="cart-summary__row">
                    <dt>No disponibles</dt>
                    <dd>{unitsLabel(unavailableUnits)}</dd>
                  </div>
                )}
                <div className="cart-summary__row cart-summary__row--total">
                  <dt>Total</dt>
                  <dd aria-live="polite">{formatPrice(totalAmount)}</dd>
                </div>
              </dl>

              <button
                type="button"
                className="button button--primary cart-summary__confirm"
                disabled={!verified || totalUnits === 0}
                onClick={() => setDemoConfirmed(true)}
              >
                Confirmar pedido
              </button>

              <div role="status" className="cart-summary__status">
                {demoConfirmed && (
                  <p className="cart-summary__message">
                    La confirmación de pedidos estará disponible muy pronto. Tu carrito se
                    conserva para cuando quieras volver.
                  </p>
                )}
              </div>

              <Link to="/menu" className="button button--outline cart-summary__continue">
                Seguir comprando
              </Link>

              {branch && (
                <div className="cart-summary__branch">
                  <p className="cart-summary__branch-title">Sucursal {branch.name}</p>
                  {branch.address && (
                    <p className="cart-summary__branch-detail">
                      <MapPin aria-hidden="true" />
                      <span>{branch.address}</span>
                    </p>
                  )}
                  {hours.length > 0 && (
                    <p className="cart-summary__branch-detail">
                      <Clock aria-hidden="true" />
                      <span>
                        {hours.map((row) => (
                          <span key={row.days} className="cart-summary__hours">
                            <strong>{row.days}</strong> {row.hours}
                          </span>
                        ))}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    </article>
  )
}

export default CartPage
