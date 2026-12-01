import { Beer, CakeSlice, Coffee, Croissant, CupSoda, EggFried, Leaf, Sandwich, UtensilsCrossed } from 'lucide-react'

import './MenuMedia.css'

// Iconos de los marcadores provisionales (clave `icon` de cada categoría).
const ICONS = {
  coffee: Coffee,
  tea: Leaf,
  'iced-coffee': CupSoda,
  breakfast: EggFried,
  sandwich: Sandwich,
  pastry: Croissant,
  cake: CakeSlice,
  beer: Beer,
}

// Fotografía de una categoría o producto del menú.
// Si `image` es null muestra un marcador provisional (color + icono) que ocupa
// el mismo espacio, para reemplazarlo luego por la foto real sin tocar el diseño.
// image.position (opcional): object-position para ajustar el recorte.
// shape: 'cover' (rellena su contenedor) | 'circle' (círculo 1:1).
// tone: color del marcador. subtle: marcador claro (para las fotos de producto).
// decorative: alt vacío cuando el texto de al lado ya nombra la foto (p. ej. en un enlace).
// loading / fetchPriority: 'eager' + 'high' para la foto principal visible al cargar.
function MenuMedia({
  image,
  icon,
  tone = 'cafe',
  shape = 'cover',
  subtle = false,
  loading = 'lazy',
  fetchPriority,
  decorative = false,
  className = '',
}) {
  const classes = `menu-media menu-media--${shape} ${className}`.trim()

  if (image) {
    return (
      <img
        src={image.src}
        alt={decorative ? '' : (image.alt ?? '')}
        width={image.width}
        height={image.height}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        style={image.position ? { objectPosition: image.position } : undefined}
        className={`${classes} menu-media--image`}
      />
    )
  }

  const Icon = ICONS[icon] ?? UtensilsCrossed
  const toneClass = subtle ? 'menu-media--subtle' : `menu-media--${tone}`

  return (
    <div className={`${classes} menu-media--placeholder ${toneClass}`} aria-hidden="true">
      <Icon className="menu-media__icon" strokeWidth={1.25} />
    </div>
  )
}

export default MenuMedia
