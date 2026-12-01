// Valores de negocio compartidos con el PRD v2.0.

export const ROLES = Object.freeze({ SUPERADMIN: 'superadmin', ADMIN: 'admin', PERSONAL: 'personal' });
// Roles que el panel normal y el super admin pueden asignar desde la API. superadmin solo se crea por consola.
export const ROLES_ASIGNABLES = Object.freeze(['admin', 'personal']);

export const ESTADOS_PEDIDO = Object.freeze(['pendiente', 'confirmado', 'listo', 'entregado', 'cancelado']);

// Transiciones válidas (TRD 3, colección orders).
export const TRANSICIONES = Object.freeze({
  pendiente: ['confirmado', 'cancelado'],
  confirmado: ['listo', 'cancelado'],
  listo: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
});

// Franjas horarias del PRD (reglas de los reportes). "hasta" es exclusivo.
export const FRANJAS = Object.freeze([
  { clave: 'manana', nombre: 'Mañana', desde: '08:00', hasta: '11:00' },
  { clave: 'mediodia', nombre: 'Mediodía', desde: '11:00', hasta: '15:00' },
  { clave: 'tarde', nombre: 'Tarde', desde: '15:00', hasta: '20:00' },
]);
export const CLAVES_FRANJA = FRANJAS.map((f) => f.clave);

// Eventos que el navegador puede registrar (PRD, eventos de seguimiento).
// purchase solo lo envía el servidor.
export const EVENTOS_PUBLICOS = Object.freeze(['view_item_list', 'view_item', 'add_to_cart', 'begin_checkout']);

export const PREFIJO_PEDIDO = 'TYP-';

export const IMAGEN_MAX_BYTES = 2 * 1024 * 1024; // 2 MB (RF-13)
export const CSV_MAX_BYTES = 2 * 1024 * 1024;
export const ASISTENTE_MAX_CARACTERES = 500;
