import { OPENING_HOURS } from './home.js'
import { SOCIAL_PROFILES } from './social.js'

// Datos de contacto generales de Typica (confirmados por el negocio).
// Los componentes leen estos valores; no escribirlos dentro del JSX.
// Si un valor falta (null o lista vacía), la página muestra "Por confirmar".
//
// ⚠ El WhatsApp general es solo de CONTACTO: no se usa para registrar pedidos
// hasta confirmar que es el canal comercial de la sucursal de Santa Cruz
// (ver ordersWhatsapp en src/data/commerce.js).
export const CONTACT_INFO = {
  // Teléfonos tal como se muestran; el enlace tel: se genera a partir de ellos.
  phones: ['+591 2 243-1122', '+591 6885-5594'],
  // WhatsApp tal como se muestra; el enlace es https://wa.me/59162500040
  whatsapp: '+591 62500040',
  // Correos electrónicos (enlaces mailto:).
  emails: ['info@typica.com.bo', 'pedidos@typica.com.bo'],
  // Horario de atención: el mismo horario confirmado que muestran el inicio y el
  // pie de página (OPENING_HOURS en home.js), para que el sitio no se contradiga.
  hours: OPENING_HOURS.map((item) => `${item.days}: ${item.hours}`).join(' · '),
}

// Motivos del formulario de contacto (value se enviará al backend en el futuro).
export const CONTACT_REASONS = [
  { value: 'consulta', label: 'Consulta general' },
  { value: 'eventos', label: 'Eventos y reservas' },
  { value: 'sugerencias', label: 'Sugerencias' },
  { value: 'reclamos', label: 'Reclamos' },
  { value: 'trabajo', label: 'Trabaja con nosotros' },
  { value: 'otros', label: 'Otros' },
]

// Redes sociales oficiales. url: null hasta tener el enlace oficial
// (mientras tanto el icono se muestra sin enlace).
// Instagram y TikTok salen de src/data/social.js (enlaces confirmados).
export const SOCIAL_LINKS = [
  { id: 'instagram', label: 'Instagram', url: SOCIAL_PROFILES.instagram.url },
  { id: 'facebook', label: 'Facebook', url: null },
  { id: 'tiktok', label: 'TikTok', url: SOCIAL_PROFILES.tiktok.url },
  { id: 'whatsapp', label: 'WhatsApp', url: null },
]

// Enlace tel: a partir del número mostrado: '+591 2 243-1122' → tel:+59122431122
export function getPhoneUrl(number) {
  const digits = number?.replace(/\D/g, '')
  return digits ? `tel:+${digits}` : null
}

// Enlace de WhatsApp a partir del número mostrado: '+591 62500040' → https://wa.me/59162500040
export function getWhatsAppUrl(number) {
  if (!number) return null
  const digits = number.replace(/\D/g, '')
  return digits ? `https://wa.me/${digits}` : null
}
