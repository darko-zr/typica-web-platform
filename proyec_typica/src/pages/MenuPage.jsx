import { useRef } from 'react'

import CategoryGrid from '../components/CategoryGrid/CategoryGrid.jsx'
import MenuStatus from '../components/MenuStatus/MenuStatus.jsx'
import PageBanner from '../components/PageBanner/PageBanner.jsx'
import { PAGE_BANNERS } from '../data/media.js'
import { useAsyncData } from '../hooks/useAsyncData.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { useFocusAfterRetry } from '../hooks/useFocusAfterRetry.js'
import { getCategories, peekCategories } from '../services/menuService.js'
import './MenuPage.css'

const INTRO =
  'Desde el primer café de la mañana hasta ese antojo dulce de la tarde. Filtra por categoría y arma tu pedido.'

// Página /menu: portada con la foto de Typica y cuadrícula de categorías.
// Las categorías llegan desde menuService (hoy datos locales, mañana la API).
function MenuPage() {
  useDocumentTitle('Menú')
  const { status, data: categories, retrying, recovered, retry } = useAsyncData(
    getCategories,
    peekCategories,
  )
  const categoriesRef = useRef(null)
  useFocusAfterRetry(categoriesRef, { status, recovered })

  return (
    <div className="menu-page">
      <PageBanner
        image={PAGE_BANNERS.menu}
        title="Menú"
        titleId="menu-titulo"
        subtitle={INTRO}
      />

      <section
        ref={categoriesRef}
        className="menu-page__categories container"
        aria-label="Categorías del menú"
        tabIndex={-1}
      >
        {status === 'loading' && (
          <>
            <MenuStatus status="loading" message="Cargando categorías…" />
            <CategoryGrid loading />
          </>
        )}

        {status === 'error' && (
          <MenuStatus
            status="error"
            message="No pudimos cargar el menú. Inténtalo de nuevo en unos segundos."
            onRetry={retry}
            retrying={retrying}
          />
        )}

        {status === 'success' &&
          (categories.length > 0 ? (
            <CategoryGrid categories={categories} />
          ) : (
            <MenuStatus status="empty" message="El menú aún no tiene categorías disponibles." />
          ))}
      </section>
    </div>
  )
}

export default MenuPage
