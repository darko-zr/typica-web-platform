// Fotografía con sus tamaños alternativos (srcSet) cuando los tiene.
// image: { src, srcSet?, width, height, alt, position? }
// sizes: ancho aproximado en pantalla (solo se usa si hay srcSet).
// position: object-position para ajustar el recorte.
function Photo({ image, sizes, className = '', loading = 'lazy', fetchPriority }) {
  return (
    <img
      src={image.src}
      srcSet={image.srcSet}
      sizes={image.srcSet ? sizes : undefined}
      alt={image.alt}
      width={image.width}
      height={image.height}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      className={className}
      style={image.position ? { objectPosition: image.position } : undefined}
    />
  )
}

export default Photo
