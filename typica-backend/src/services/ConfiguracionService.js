// ConfiguracionService: configuración global del sitio que administra el super admin.
// Se guarda en un solo documento (site_settings) y se mantiene en memoria 15 segundos.
import env from '../config/env.js';
import { SiteSettings } from '../models/index.js';

const TTL_MS = 15000;
let cache = null;
let cacheHasta = 0;

const ENV_FUNCIONES = {
  prediccion: () => env.FEATURE_PREDICCION,
  recomendaciones: () => env.FEATURE_RECOMENDACIONES,
  asistente: () => env.FEATURE_ASISTENTE,
};

export async function obtener({ forzar = false } = {}) {
  if (!forzar && cache && Date.now() < cacheHasta) return cache;
  let doc = await SiteSettings.findById('global').lean();
  if (!doc) {
    doc = (await SiteSettings.findOneAndUpdate({ _id: 'global' }, { $setOnInsert: { _id: 'global' } }, { upsert: true, returnDocument: 'after' })).toObject();
  }
  cache = doc;
  cacheHasta = Date.now() + TTL_MS;
  return cache;
}

export function invalidar() {
  cache = null;
  cacheHasta = 0;
}

/** Número de WhatsApp vigente: el de la configuración o, si no hay, el del entorno. Usa la caché (sincrónico). */
export function numeroWhatsApp() {
  return cache?.whatsapp_phone || env.WHATSAPP_PHONE;
}

/** Una función de IA está activa si la configuración lo dice; si la configuración es null, manda la variable de entorno. */
export async function funcionActiva(nombre) {
  const c = await obtener();
  const valor = c.funciones?.[nombre];
  return valor === null || valor === undefined ? ENV_FUNCIONES[nombre]() : valor;
}

/** Vista con los valores efectivos (configuración + entorno) para el portal. */
export async function vista() {
  const c = await obtener({ forzar: true });
  const efectivas = {};
  for (const k of Object.keys(ENV_FUNCIONES)) efectivas[k] = c.funciones?.[k] ?? ENV_FUNCIONES[k]();
  return {
    ...c,
    id: undefined,
    _id: undefined,
    whatsapp_efectivo: c.whatsapp_phone || env.WHATSAPP_PHONE,
    funciones_efectivas: efectivas,
  };
}

/** Datos públicos para el sitio (GET /api/inicio). */
export async function publica() {
  const c = await obtener();
  return {
    nombre_negocio: c.nombre_negocio,
    pedidos_habilitados: c.pedidos_habilitados,
    mensaje_pedidos_pausados: c.pedidos_habilitados ? null : c.mensaje_pedidos_pausados,
    mantenimiento: c.modo_mantenimiento,
    mensaje_mantenimiento: c.modo_mantenimiento ? c.mensaje_mantenimiento : null,
    aviso: c.aviso?.activo ? { texto: c.aviso.texto, tipo: c.aviso.tipo } : null,
  };
}

export async function actualizar(cambios, actorId) {
  const plano = {};
  for (const [k, v] of Object.entries(cambios)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [k2, v2] of Object.entries(v)) plano[`${k}.${k2}`] = v2;
    } else plano[k] = v;
  }
  await SiteSettings.updateOne({ _id: 'global' }, { $set: { ...plano, actualizado_por: actorId ?? null } }, { upsert: true });
  invalidar();
  return vista();
}
