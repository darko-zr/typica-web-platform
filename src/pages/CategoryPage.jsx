import { useCallback, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'

import CategoryBanner from '../components/CategoryBanner/CategoryBanner.jsx'
import CategoryNavigation from '../components/CategoryNavigation/CategoryNavigation.jsx'
import MenuStatus from '../components/MenuStatus/MenuStatus.jsx'
import PhotoCredits from '../components/PhotoCredits/PhotoCredits.jsx'
import ProductList from '../components/ProductList/ProductList.jsx'
import { useAsyncData } from '../hooks/useAsyncData.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { useFocusAfterRetry } from '../hooks/useFocusAfterRetry.js'
import { getCategoryView, peekCategoryView } from '../services/menuService.js'
import './CategoryPage.css'

function BackToMenuLink() {
  return (
    <Link to="/menu" className="category-page__back">
      <ArrowLeft className="category-page__back-icon" aria-hidden="true" />
      Volver al menú
    </Link>
  )
}

function getTitle(status, view) {
  if (status !== 'success') return 'Menú'
  if (view.category) return `${view.category.name} · Menú`
  return view.redirectTo ? 'Menú' : 'Categoría no encontrada'
}

// Página /menu/:categorySlug: una sola página reutilizable para todas las
// categorías. Los datos llegan desde menuService (hoy locales, mañana la API).
function CategoryPage() {
  const { categorySlug } = useParams()
  const location = useLocation()
  const loadView = useCallback(() => getCategoryView(categorySlug), [categorySlug])
  const peekView = useCallback(() => peekCategoryView(categorySlug), [categorySlug])
  const { status, data: view, retrying, recovered, retry } = useAsyncData(loadView, peekView)
  const pageRef = useRef(null)
  useFocusAfterRetry(pageRef, { status, recovered })
  useDocumentTitle(getTitle(status, view))

  if (status === 'loading' || status === 'error') {
    return (
      <article className="category-page">
        <div className="category-page__top container">
          <BackToMenuLink />
        </div>

        <CategoryBanner category={null} />

        <div className="category-page__body container">
          {status === 'loading' ? (
            <MenuStatus status="loading" message="Cargando productos…" visible />
          ) : (
            <MenuStatus
              status="error"
              message="No pudimos cargar esta categoría. Inténtalo de nuevo en unos segundos."
              onRetry={retry}
              retrying={retrying}
            />
          )}
        </div>
      </article>
    )
  }

  const { category, categories, sections, redirectTo } = view

  // Enlace antiguo (p. ej. /menu/cafes-frios): se reemplaza por la categoría nueva,
  // conservando los parámetros (?...) y el fragmento (#...) del enlace.
  if (redirectTo) {
    return (
      <Navigate
        to={{ pathname: `/menu/${redirectTo}`, search: location.search, hash: location.hash }}
        replace
      />
    )
  }

  if (!category) {
    return (
      <section
        ref={pageRef}
        className="category-page category-page--missing container section"
        tabIndex={-1}
      >
        <h1>Categoría no encontrada</h1>
        <p>La categoría que buscas no existe o ya no está disponible.</p>
        <BackToMenuLink />
      </section>
    )
  }

  const products = sections.flatMap((section) => section.products)

  return (
    <article ref={pageRef} className="category-page" tabIndex={-1}>
      <div className="category-page__top container">
        <BackToMenuLink />
      </div>

      <CategoryBanner category={category} />

      <div className="category-page__body container">
        <CategoryNavigation categories={categories} activeSlug={category.slug} />

        {sections.length > 0 ? (
          <ProductList
            sections={sections}
            fallbackLabel={`Productos de ${category.name}`}
            icon={category.icon}
          />
        ) : (
          <MenuStatus status="empty" message="Aún no hay productos en esta categoría." />
        )}

        <PhotoCredits products={products} />
      </div>
    </article>
  )
}

export default CategoryPage
