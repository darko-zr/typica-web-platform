import { SOCIAL_PROFILES } from './social.js'

// Usar portadas autorizadas. Las portadas locales pueden guardarse en public/redes/tiktok/.
// Cada video: { url: 'enlace directo de la cuenta oficial', title, poster: { src, alt, width, height } }.
// El identificador se obtiene del enlace. avatar usa el mismo formato de imagen.
// stats contiene { label, value } y updatedAt es YYYY-MM-DD.
export const TIKTOK_GALLERY = {
  name: 'Typica Café Tostaduría',
  avatar: null,
  bio: null,
  stats: [],
  updatedAt: null,
  videos: [
    { url: 'https://www.tiktok.com/@typica_cafe/video/7712253935368539400', title: 'Video 1 de Typica', poster: null },
    { url: 'https://www.tiktok.com/@typica_cafe/video/7538972333072076088', title: 'Video 2 de Typica', poster: null },
    { url: 'https://www.tiktok.com/@typica_cafe/video/7532570237057748280', title: 'Video 3 de Typica', poster: null },
  ],
}

const profilePath = new URL(SOCIAL_PROFILES.tiktok.url)

function getVideoId(url) {
  try {
    const video = new URL(url)
    if (video.origin !== profilePath.origin) return null
    const prefix = `${profilePath.pathname}/video/`
    if (!video.pathname.startsWith(prefix)) return null
    const id = video.pathname.slice(prefix.length).replace(/\/$/, '')
    return /^\d+$/.test(id) ? id : null
  } catch {
    return null
  }
}

export const TIKTOK_VIDEOS = [...new Map(TIKTOK_GALLERY.videos.flatMap((video) => {
  const id = getVideoId(video.url)
  if (!id || !video.title) return []
  return [[id, { ...video, id }]]
})).values()]
