import { Link } from 'react-router-dom'

import CategoryCard from '../CategoryCard/CategoryCard.jsx'
import { MENU_INTRO } from '../../data/home.js'
import { useAsyncData } from '../../hooks/useAsyncData.js'
import { getCategories, peekCategories } from '../../services/menuService.js'
import './MenuIntro.css'

// Elige las categorías destacadas (MENU_INTRO.featuredSlugs) en ese orden.
function pickFeatured(categories) {
  return MENU_INTRO.featuredSlugs
    .map((slug) => categories.find((category) => category.slug === slug))
    .filter(Boolean)
}

// "Nuestro menú": título y texto, tres categorías con foto (enlaces a cada una)
// y el botón hacia el menú completo. Las categorías llegan desde menuService.
// Mientras cargan se muestran tres huecos del mismo tamaño; si fallan, solo el
// texto y el botón (el menú completo sigue a un clic).
function MenuIntro() {
  const { status, data: categories } = useAsyncData(getCategories, peekCategories)
  const featured = status === 'success' ? pickFeatured(categories) : []

  return (
    <section className="menu-intro" aria-labelledby="menu-intro-titulo">
      <div className="menu-intro__inner container">
        <h2 id="menu-intro-titulo" className="menu-intro__title">
          {MENU_INTRO.title}
        </h2>

        <p className="menu-intro__text">{MENU_INTRO.text}</p>

        {status === 'loading' && (
          <ul className="menu-intro__categories" aria-hidden="true">
            {MENU_INTRO.featuredSlugs.map((slug) => (
              <li key={slug}>
                <CategoryCard category={null} />
              </li>
            ))}
          </ul>
        )}

        {featured.length > 0 && (
          <ul className="menu-intro__categories">
            {featured.map((category) => (
              <li key={category.id}>
                <CategoryCard category={category} />
              </li>
            ))}
          </ul>
        )}

        <Link to={MENU_INTRO.to} className="cta-button">
          {MENU_INTRO.buttonLabel}
        </Link>
      </div>
    </section>
  )
}

export default MenuIntro
