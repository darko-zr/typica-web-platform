import { RouterProvider } from 'react-router-dom'

import CartProvider from './context/CartProvider.jsx'
import { router } from './router/router.jsx'

function App() {
  return (
    <CartProvider>
      <RouterProvider router={router} />
    </CartProvider>
  )
}

export default App
