import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation, useNavigationType } from 'react-router-dom'

import Footer from '../components/Footer/Footer.jsx'
import MobileHeader from '../components/MobileHeader/MobileHeader.jsx'
import Navbar from '../components/Navbar/Navbar.jsx'
import Sidebar from '../components/Sidebar/Sidebar.jsx'
import { scrollToElement } from '../utils/scroll.js'
import './MainLayout.css'

const CONTENT_ID = 'contenido'

// Devuelve el elemento al que apunta el # de la URL, o null si no existe o está mal formado.
function getHashTarget(hash) {
  if (!hash) return null
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)))
  } catch {
    return null
  }
}

// Estructura común: barra lateral en escritorio, barra superior en móvil.
function MainLayout() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const isFirstRender = useRef(true)
  const scrollPositions = useRef(new Map())
  const currentScrollY = useRef(0)

  // La posición de scroll al volver Atrás/Adelante la gestiona esta app, no el navegador.
  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'

    const handleScroll = () => {
      currentScrollY.current = window.scrollY
    }
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.history.scrollRestoration = previous
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  // Al salir de cada entrada del historial se guarda su posición de scroll.
  useEffect(() => {
    const positions = scrollPositions.current
    const key = location.key
    return () => {
      positions.set(key, currentScrollY.current)
    }
  }, [location.key])

  // En cada navegación:
  // - Atrás/Adelante: volver a la posición guardada.
  // - Enlace con #: ir a esa sección (ej. /#nosotros).
  // - Enlace normal: ir al inicio de la página.
  // Además se mueve el foco al destino para teclado y lectores de pantalla.
  // location.key cambia también al pulsar de nuevo el mismo enlace.
  useEffect(() => {
    const isInitialLoad = isFirstRender.current
    isFirstRender.current = false

    if (navigationType === 'POP' && scrollPositions.current.has(location.key)) {
      window.scrollTo({ top: scrollPositions.current.get(location.key) })
      return
    }

    const target = getHashTarget(location.hash)

    if (target) {
      // En la carga inicial se desplaza, pero no se roba el foco.
      scrollToElement(target, { focus: !isInitialLoad })
      return
    }

    if (isInitialLoad) return

    window.scrollTo({ top: 0 })
    document.getElementById(CONTENT_ID)?.focus({ preventScroll: true })
  }, [location.key, location.hash, navigationType])

  // Inicio usa la barra lateral; el resto de páginas, la barra superior (Navbar).
  const isHome = location.pathname === '/'

  return (
    <div className={`main-layout ${isHome ? 'main-layout--sidebar' : 'main-layout--topbar'}`}>
      <Link
        className="skip-link"
        to={{ pathname: location.pathname, search: location.search, hash: CONTENT_ID }}
      >
        Saltar al contenido
      </Link>

      {isHome ? <Sidebar /> : <Navbar />}
      <MobileHeader />

      <main id={CONTENT_ID} className="main-layout__content scroll-target" tabIndex={-1}>
        {/* La key reinicia la animación de entrada en cada cambio de página
            (no al saltar a una sección con # dentro de la misma página). */}
        <div key={location.pathname} className="main-layout__page">
          <Outlet />
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default MainLayout
