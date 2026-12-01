import AddToCartControl from '../AddToCartControl/AddToCartControl.jsx'
import MenuMedia from '../MenuMedia/MenuMedia.jsx'
import { formatPrice } from '../../utils/price.js'
import './ProductItem.css'

// Tarjeta de un producto del menú: foto circular, nombre, descripción breve,
// precio en bolivianos, estado (agotado o de temporada) y el
// control para agregarlo al carrito. Todo sale de los datos del producto.
// icon: icono de la categoría para el marcador si el producto no tiene foto.
// La foto es decorativa (alt vacío): el nombre del producto ya está al lado.
function ProductItem({ product, icon }) {
  const price = formatPrice(product.price)
  const isSoldOut = !product.available
  const hasTags = isSoldOut || product.seasonal

  return (
    <article className={`product-card${isSoldOut ? ' product-card--sold-out' : ''}`}>
      <div className="product-card__photo">
        <MenuMedia image={product.image} icon={icon} shape="circle" subtle decorative />
      </div>

      <div className="product-card__body">
        <h3 className="product-card__name">{product.name}</h3>

        {product.description && (
          <p className="product-card__description">{product.description}</p>
        )}

        {hasTags && (
          <ul className="product-card__tags" role="list">
            {isSoldOut && <li className="product-card__tag product-card__tag--sold-out">Agotado</li>}
            {product.seasonal && (
              <li className="product-card__tag product-card__tag--seasonal">De temporada</li>
            )}
          </ul>
        )}
      </div>

      <div className="product-card__footer">
        {price ? (
          <p className="product-card__price">
            {price}
          </p>
        ) : (
          <p className="product-card__price product-card__price--pending">Precio por confirmar</p>
        )}
        <AddToCartControl product={product} />
      </div>
    </article>
  )
}

export default ProductItem
