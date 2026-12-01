import CategoryCard from '../CategoryCard/CategoryCard.jsx'
import './CategoryGrid.css'

// Cuadrícula de categorías del menú: 1 columna en pantallas muy estrechas,
// 2 en móvil y tablet, 4 en escritorio (dos filas de cuatro).
// Con loading = true muestra `placeholderCount` esqueletos del mismo tamaño,
// para que la página no salte cuando lleguen los datos.
function CategoryGrid({ categories = [], loading = false, placeholderCount = 8 }) {
  if (loading) {
    return (
      <ul className="category-grid" aria-hidden="true">
        {Array.from({ length: placeholderCount }, (_, index) => (
          <li key={index} className="category-grid__item">
            <CategoryCard category={null} />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className="category-grid">
      {categories.map((category) => (
        <li key={category.id} className="category-grid__item">
          <CategoryCard category={category} />
        </li>
      ))}
    </ul>
  )
}

export default CategoryGrid
