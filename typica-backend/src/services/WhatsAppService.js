// WhatsAppService: mensaje y enlace de clic para chatear (TRD 4.3).
// Formato: https://wa.me/<numero>?text=<mensaje>. El número va solo con dígitos y prefijo 591.
import { numeroWhatsApp } from './ConfiguracionService.js';
import { aCentavos, formatoBs } from '../utils/dinero.js';
import { partesLocales } from '../utils/tiempo.js';

export function numeroLimpio(numero = numeroWhatsApp()) {
  return String(numero).replace(/\D/g, '').replace(/^0+/, '');
}

/** "Hola Typica, soy Ana. Pedido TYP-0012: 2 x Cappuccino (Bs 36,00). Total: Bs 36,00. Recojo a las 10:30." */
export function construirMensaje({ numero, nombre, items, total, hora_recojo }) {
  const lineas = items
    .map((i) => `${i.cantidad} x ${i.nombre} (${formatoBs(aCentavos(i.precio_unitario) * i.cantidad)})`)
    .join(', ');
  const hora = hora_recojo instanceof Date ? partesLocales(hora_recojo).hora : hora_recojo;
  return `Hola Typica, soy ${nombre}. Pedido ${numero}: ${lineas}. Total: ${formatoBs(aCentavos(total))}. Recojo a las ${hora}.`;
}

export function construirEnlace(mensaje, numero = numeroWhatsApp()) {
  return `https://wa.me/${numeroLimpio(numero)}?text=${encodeURIComponent(mensaje)}`;
}
