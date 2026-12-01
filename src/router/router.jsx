import { createBrowserRouter } from 'react-router-dom'

import MainLayout from '../layouts/MainLayout.jsx'
import AboutPage from '../pages/AboutPage.jsx'
import CartPage from '../pages/CartPage.jsx'
import CategoryPage from '../pages/CategoryPage.jsx'
import CityLocationsPage from '../pages/CityLocationsPage.jsx'
import ContactPage from '../pages/ContactPage.jsx'
import HomePage from '../pages/HomePage.jsx'
import LocationsPage from '../pages/LocationsPage.jsx'
import MenuPage from '../pages/MenuPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'

// Rutas del sitio. Las nuevas páginas se agregan como hijas de MainLayout.
// Las secciones aún no desarrolladas pueden usar PlaceholderPage (src/pages).
const routes = [
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'nosotros', element: <AboutPage /> },
      { path: 'menu', element: <MenuPage /> },
      // Una sola página para todas las categorías (/menu/cafes, /menu/postres...).
      { path: 'menu/:categorySlug', element: <CategoryPage /> },
      { path: 'sucursales', element: <LocationsPage /> },
      // Una sola página para todas las ciudades (/sucursales/la-paz, /sucursales/sucre...).
      { path: 'sucursales/:citySlug', element: <CityLocationsPage /> },
      { path: 'contacto', element: <ContactPage /> },
      { path: 'carrito', element: <CartPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

// basename sigue la opción `base` de Vite, por si el sitio se publica en una subcarpeta.
export const router = createBrowserRouter(routes, {
  basename: import.meta.env.BASE_URL,
})
