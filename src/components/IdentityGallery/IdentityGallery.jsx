import { IDENTITY_GALLERY_ROWS } from '../../data/gallery.js'
import './IdentityGallery.css'

// Galería de fotos de Typica: filas de tres fotos del mismo tamaño.
// Cada foto llena una celda de formato fijo con object-fit: cover (sin deformarse).
function IdentityGallery({ rows = IDENTITY_GALLERY_ROWS }) {
  return (
    <section className="identity-gallery" aria-label="Galería de Typica">
      <div className="identity-gallery__inner container">
        {rows.map((row) => (
          <div
            key={row.map((image) => image.src).join('|')}
            className="identity-gallery__row"
          >
            {row.map((image) => (
              <figure key={image.src} className="identity-gallery__item">
                <img
                  src={image.src}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  loading="lazy"
                  decoding="async"
                  className="identity-gallery__image"
                />
              </figure>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

export default IdentityGallery
