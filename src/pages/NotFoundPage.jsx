import { Link } from 'react-router-dom'

// Página para rutas que no existen. El botón usa el estilo compartido
// (.button, al menos 48 px de alto: cómodo de tocar con el dedo).
function NotFoundPage() {
  return (
    <section className="container section">
      <h1>Página no encontrada</h1>
      <p>La página que buscas no existe o cambió de dirección.</p>
      <Link to="/" className="button button--primary">
        Volver al inicio
      </Link>
    </section>
  )
}

export default NotFoundPage
