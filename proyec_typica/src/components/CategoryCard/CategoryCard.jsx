import { Link } from 'react-router-dom'

import MenuMedia from '../MenuMedia/MenuMedia.jsx'
import './CategoryCard.css'

// Acceso a una categoría del menú: toda la foto es un único enlace.
// Con mouse, al pasar el cursor (o al enfocar con teclado) la foto se oscurece
// y aparece el nombre en el centro. En pantallas táctiles se ve siempre así.
// Sin categoría (category = null) se muestra un esqueleto de carga del mismo tamaño.
function CategoryCard({ category }) {
  if (!category) {
    return <div className="category-card category-card--skeleton" aria-hidden="true" />
  }

  return (
    <Link to={`/menu/${category.slug}`} className="category-card">
      <MenuMedia image={category.image} icon={category.icon} decorative />

      <span className="category-card__overlay">
        <span className="category-card__name">{category.name}</span>
      </span>
    </Link>
  )
}

export default CategoryCard
