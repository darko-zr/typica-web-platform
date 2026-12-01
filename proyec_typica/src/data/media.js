// Rutas de los archivos multimedia de public/.
// BASE_URL mantiene las rutas correctas si el sitio se publica en una subcarpeta.
const base = import.meta.env.BASE_URL

export const LOGOS = {
  negro: {
    src: `${base}logo/Logo_typica.png`,
    width: 2172,
    height: 724,
  },
  blanco: {
    src: `${base}logo/Logotipo_typica_blanco.png`,
    width: 2120,
    height: 742,
  },
}

export const MASCOTS = {
  perro: {
    src: `${base}mascotas/perro.png`,
    width: 1536,
    height: 1024,
  },
  bolsaCafe: {
    src: `${base}mascotas/bolsa_cafe.png`,
    width: 1312,
    height: 1199,
  },
}

// Fotografías de banners de páginas interiores.
// position: object-position para recortar la foto en un banner panorámico.
export const PAGE_BANNERS = {
  contacto: {
    src: `${base}identidad/typica1lugar.png`,
    width: 1201,
    height: 1200,
    position: 'center 55%',
  },
  menu: {
    src: `${base}menu/typica1fondo.avif`,
    width: 2600,
    height: 1733,
    position: 'center 30%',
  },
  // Copia WebP optimizada de identidad/typica2lugar.png (800 px y tamaño original).
  sucursales: {
    src: `${base}sucursales/portada-typica2lugar-800.webp`,
    srcSet: `${base}sucursales/portada-typica2lugar-800.webp 800w, ${base}sucursales/portada-typica2lugar-1201.webp 1201w`,
    width: 1201,
    height: 1200,
    position: 'center 60%',
  },
}

// Videos ambientales de la portada: se reproducen en este orden y vuelven a empezar.
export const HERO_VIDEOS = [
  `${base}videos/video1cafe.mp4`,
  `${base}videos/video2cafe.mp4`,
  `${base}videos/video3cafe.mp4`,
  `${base}videos/video4cafe.mp4`,
]

// Velocidad de reproducción de los videos de la portada (1 = normal).
export const HERO_VIDEO_PLAYBACK_RATE = 0.75
