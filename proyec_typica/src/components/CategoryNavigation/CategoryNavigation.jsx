import { Link } from 'react-router-dom'

import './CategoryNavigation.css'

// Navegación entre categorías dentro de /menu/:categorySlug. Un único componente
// para todas: los botones se generan a partir de las categorías del menú.
// activeSlug es el slug de la categoría que resolvió la página a partir de la
// ruta actual; se compara con él (y no con el texto de la URL) para que la
// activa se marque aunque la dirección llegue codificada (/menu/%63afes).
// Si no caben en una fila, bajan a la siguiente: ningún nombre se corta.
function CategoryNavigation({ categories, activeSlug }) {
  return (
    <nav className="category-nav" aria-label="Categorías del menú">
      <ul className="category-nav__list">
        {categories.map((category) => (
          <li key={category.id} className="category-nav__item">
            <Link
              to={`/menu/${category.slug}`}
              className="category-nav__link"
              aria-current={category.slug === activeSlug ? 'page' : undefined}
            >
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default CategoryNavigation
