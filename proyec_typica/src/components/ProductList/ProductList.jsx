import ProductItem from '../ProductItem/ProductItem.jsx'
import './ProductList.css'

// Cuadrícula de productos de una categoría, agrupada por subcategorías.
// icon: icono de la categoría para los productos sin foto.
// sections: [{ id, title, products }] (ver getCategorySections en menuService).
// Las secciones sin título (productos sin subcategoría) solo muestran la lista.
function ProductList({ sections, fallbackLabel, icon }) {
  return (
    <div className="product-list">
      {sections.map((section) => {
        const titleId = `subcategoria-${section.id}`

        return (
          <section key={section.id} className="product-list__section" aria-labelledby={titleId}>
            {section.title ? (
              <header className="product-list__header">
                <h2 id={titleId} className="product-list__title">
                  {section.title}
                </h2>
              </header>
            ) : (
              // Sin subcategoría: título solo para lectores de pantalla,
              // así los nombres de producto (h3) no saltan desde el h1.
              <h2 id={titleId} className="visually-hidden">
                {fallbackLabel}
              </h2>
            )}

            <ul className="product-list__items">
              {section.products.map((product) => (
                <li key={product.id} className="product-list__item">
                  <ProductItem product={product} icon={icon} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export default ProductList
