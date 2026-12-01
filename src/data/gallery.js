// Fotografías reales de Typica (public/identidad/) que usa la página de inicio.
// width y height son las medidas reales de cada archivo: evitan saltos al cargar.
// Nota: las fotos de comida miden 172 × 224 px; a tamaño grande se ven ampliadas.
const base = import.meta.env.BASE_URL

export const TYPICA_PHOTOS = {
  mesa1: {
    src: `${base}identidad/typica1mesa.webp`,
    width: 410,
    height: 510,
    alt: 'Mesa de madera con dos cafés con arte latte, una porción de torta, postres en copa y un té helado',
  },
  lugar1: {
    src: `${base}identidad/typica1lugar.png`,
    width: 1201,
    height: 1200,
    alt: 'Interior de Typica con lámparas colgantes, vitrinas y puertas de vidrio ilustradas',
  },
  lugar2: {
    src: `${base}identidad/typica2lugar.png`,
    width: 1201,
    height: 1200,
    alt: 'Rincón de Typica con mural de hojas, sofá a rayas, radio antigua y biblioteca',
  },
  lugar3: {
    src: `${base}identidad/typica3lugar.png`,
    width: 960,
    height: 1205,
    alt: 'Rincón de Typica con tocadiscos, ventanal hacia una escalera amarilla y sillón amarillo',
  },
  comida1: {
    src: `${base}identidad/comida1typica.jpg`,
    width: 172,
    height: 224,
    alt: 'Plato con huevos, tocino y pan tostado',
  },
  comida2: {
    src: `${base}identidad/comida2typica.jpg`,
    width: 172,
    height: 224,
    alt: 'Hamburguesa con queso, tomate y lechuga',
  },
}

// Galería debajo de "Nuestra historia": dos filas de tres fotos del mismo ancho,
// alineadas a los mismos bordes. Estas fotos no se repiten en el resto del inicio.
export const IDENTITY_GALLERY_ROWS = [
  [TYPICA_PHOTOS.mesa1, TYPICA_PHOTOS.lugar1, TYPICA_PHOTOS.lugar3],
  [TYPICA_PHOTOS.comida1, TYPICA_PHOTOS.lugar2, TYPICA_PHOTOS.comida2],
]
