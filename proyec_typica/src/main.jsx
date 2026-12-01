import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Fraunces con eje de tamaño óptico (opsz): los títulos grandes se ven más finos y con carácter.
import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/dm-sans'
import './styles/variables.css'
import './styles/global.css'

import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
