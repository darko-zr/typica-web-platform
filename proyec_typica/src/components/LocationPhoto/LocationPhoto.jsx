import { useState } from 'react'
import { ImageOff } from 'lucide-react'

import './LocationPhoto.css'

// Fotografía de una ciudad o sucursal.
// Si no hay foto (image = null) o no se puede cargar, muestra un marcador
// provisional claramente identificado que ocupa el mismo espacio.
// Si falla una variante de srcSet, primero reintenta con la imagen base (src).
// image: { src, srcSet?, width, height, alt, position? }
// decorative: alt vacío cuando el texto de al lado ya nombra la foto.
// placeholderLabel: texto visible del marcador (vacío = solo el icono).
// sizes / loading / fetchPriority: atributos de la imagen.
function LocationPhoto({
  image,
  decorative = false,
  placeholderLabel = '',
  sizes,
  loading = 'lazy',
  fetchPriority,
  className = '',
}) {
  // Errores de carga de la foto actual: { src, stage } con stage
  // 'variant' (falló srcSet, se prueba src) o 'base' (falló también src).
  // Si cambia la foto, el estado anterior deja de aplicarse.
  const [failure, setFailure] = useState(null)
  const stage = failure && image && failure.src === image.src ? failure.stage : null
  const classes = `location-photo ${className}`.trim()

  if (!image || stage === 'base') {
    return (
      <div className={`${classes} location-photo--placeholder`} aria-hidden={!placeholderLabel || undefined}>
        <ImageOff className="location-photo__icon" strokeWidth={1.5} aria-hidden="true" />
        {placeholderLabel && <span className="location-photo__label">{placeholderLabel}</span>}
      </div>
    )
  }

  const useSrcSet = Boolean(image.srcSet) && stage !== 'variant'

  const handleError = () => {
    setFailure({ src: image.src, stage: useSrcSet ? 'variant' : 'base' })
  }

  return (
    <img
      // Una clave distinta fuerza un <img> nuevo al pasar a la imagen base.
      key={useSrcSet ? 'srcset' : 'base'}
      src={image.src}
      srcSet={useSrcSet ? image.srcSet : undefined}
      sizes={useSrcSet ? sizes : undefined}
      alt={decorative ? '' : (image.alt ?? '')}
      width={image.width}
      height={image.height}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      onError={handleError}
      style={image.position ? { objectPosition: image.position } : undefined}
      className={`${classes} location-photo--image`}
    />
  )
}

export default LocationPhoto
