import './PhotoCredits.css'

// Créditos de las fotografías de una lista de productos.
// Las licencias CC BY exigen citar autor, licencia y fuente, e indicar los cambios.
// products: productos cuya image puede traer { isIllustrative, credit }.
function PhotoCredits({ products }) {
  const credited = products.filter((product) => product.image?.isIllustrative && product.image.credit)
  if (credited.length === 0) return null

  return (
    <details className="photo-credits">
      <summary className="photo-credits__summary">Créditos de las fotografías</summary>
      <p className="photo-credits__intro">
        Fotografías de bancos de imágenes con licencia libre, recortadas y convertidas a WebP.
      </p>
      <ul className="photo-credits__list">
        {credited.map(({ id, name, image: { credit } }) => (
          <li key={id}>
            <strong>{name}:</strong>{' '}
            <a href={credit.source} target="_blank" rel="noopener noreferrer">
              foto{credit.author ? ` de ${credit.author}` : ''}
              <span className="visually-hidden"> (se abre en otra pestaña)</span>
            </a>
            {', '}
            <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer">
              {credit.license}
              <span className="visually-hidden"> (se abre en otra pestaña)</span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}

export default PhotoCredits
