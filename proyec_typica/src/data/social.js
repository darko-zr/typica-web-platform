// Perfiles oficiales de Typica en redes sociales (fuente única de los enlaces).
// Los usan la sección "Más allá de la taza" de inicio y la página de contacto.
export const SOCIAL_PROFILES = {
  instagram: {
    label: 'Instagram',
    url: 'https://www.instagram.com/typica.cafe/',
    username: '@typica.cafe',
  },
  tiktok: {
    label: 'TikTok',
    url: 'https://www.tiktok.com/@typica_cafe',
    username: '@typica_cafe',
  },
}

// Redes que se muestran como iconos (cuadrícula de inicio y pie de página).
// url: null mientras no exista un enlace oficial confirmado: el icono se
// muestra sin enlace. No escribir direcciones inventadas.
export const SOCIAL_NETWORKS = {
  facebook: { label: 'Facebook', url: null },
  instagram: { label: 'Instagram', url: SOCIAL_PROFILES.instagram.url },
  tiktok: { label: 'TikTok', url: SOCIAL_PROFILES.tiktok.url },
  youtube: { label: 'YouTube', url: null },
  whatsapp: { label: 'WhatsApp', url: null },
}
