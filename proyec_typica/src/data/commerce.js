// Configuración COMERCIAL de Typica: ventas y pedidos.
//
// Las ventas y los pedidos por WhatsApp son EXCLUSIVOS de la sucursal de
// Santa Cruz. Las demás sucursales (otros departamentos y países) son solo
// informativas: no hay selección de sucursal para comprar, ni otras monedas,
// ni carritos por sucursal.
//
// Estos datos están separados de los informativos (src/data/locations.js) para
// que el futuro panel administrativo de Santa Cruz los gestione aparte.
export const COMMERCE = {
  // Sucursal que vende (id de LOCATION_BRANCHES en locations.js).
  branchId: 'santa-cruz',
  // 'demo': el carrito funciona, pero NO se registran pedidos ni se envían
  // mensajes. El modo real llegará con el backend (todavía no existe).
  mode: 'demo',
  // Moneda única: bolivianos.
  currency: 'BOB',
  // Máximo de unidades por producto en el carrito (incluye lo ya acumulado).
  maxUnitsPerProduct: 10,
  // WhatsApp para pedidos de Santa Cruz: PENDIENTE de confirmar. No usar el
  // WhatsApp general de contacto hasta que el negocio confirme que es este canal.
  ordersWhatsapp: null,
  // Clave de localStorage del carrito de demostración (cambiar el sufijo si
  // cambia la forma guardada, para descartar carritos antiguos).
  cartStorageKey: 'typica:carrito-demo:v1',
}

export const isDemoMode = COMMERCE.mode !== 'live'
