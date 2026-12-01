// RecomendacionService (RF-05): sugerencias "Va bien con" a partir de pedidos que suelen ir juntos.
// El cálculo principal lo hace el servicio de IA (POST /recommendations). Si no responde, se usa
// el mismo cálculo de soporte y lift aquí, y si no hay datos, los más vendidos de una categoría complementaria.
import env from '../config/env.js';
import { Order, Product, Category, Recommendation } from '../models/index.js';
import { hoyLocal, sumarDias, localAUtc } from '../utils/tiempo.js';
import { masVendidos } from './ReporteService.js';
import * as ai from './aiClient.js';
import { funcionActiva } from './ConfiguracionService.js';
import logger from '../utils/logger.js';

const DIAS_HISTORIA = 90;
const SOPORTE_MINIMO = 5;
const MAX_SUGERIDOS = 3;
const CAMPOS_PUBLICOS = 'nombre descripcion categoria_id precio imagen disponible de_temporada';

/** Soporte (pedidos en que aparecen juntos) y lift de cada par de productos. */
export function calcularPares(pedidos, soporteMinimo = SOPORTE_MINIMO, maximo = MAX_SUGERIDOS) {
  const n = pedidos.length;
  if (!n) return [];
  const conteo = new Map();
  const pares = new Map();
  for (const items of pedidos) {
    const unicos = [...new Set(items.map(String))];
    for (const a of unicos) conteo.set(a, (conteo.get(a) ?? 0) + 1);
    for (const a of unicos) for (const b of unicos) if (a !== b) pares.set(`${a}|${b}`, (pares.get(`${a}|${b}`) ?? 0) + 1);
  }
  const porProducto = new Map();
  for (const [k, soporte] of pares) {
    if (soporte < soporteMinimo) continue;
    const [a, b] = k.split('|');
    const lift = (soporte / n) / ((conteo.get(a) / n) * (conteo.get(b) / n));
    if (!porProducto.has(a)) porProducto.set(a, []);
    porProducto.get(a).push({ producto_id: b, soporte, lift: Math.round(lift * 100) / 100 });
  }
  return [...porProducto.entries()].map(([producto_id, lista]) => ({
    producto_id,
    sugeridos: lista.sort((x, y) => y.lift - x.lift || y.soporte - x.soporte).slice(0, maximo),
  }));
}

export async function recalcular(ahora = new Date()) {
  if (!(await funcionActiva('recomendaciones'))) return { actualizadas: 0, origen: 'desactivado' };
  const desde = localAUtc(sumarDias(hoyLocal(ahora), -DIAS_HISTORIA));
  const pedidos = (await Order.find({ createdAt: { $gte: desde }, estado: { $ne: 'cancelado' } }).select('items.producto_id').lean()).map((p) =>
    p.items.map((i) => String(i.producto_id))
  );

  let resultado;
  let origen = 'ia';
  try {
    const r = await ai.recomendar({ pedidos: pedidos.map((items) => ({ items })), soporte_minimo: SOPORTE_MINIMO, max_sugeridos: MAX_SUGERIDOS });
    if (!Array.isArray(r?.recomendaciones)) throw new Error('respuesta inválida');
    resultado = r.recomendaciones;
  } catch (err) {
    logger.warn({ err: err?.message }, 'Recomendaciones: cálculo local de respaldo');
    resultado = calcularPares(pedidos);
    origen = 'local';
  }

  const ops = resultado.map((r) => ({
    updateOne: {
      filter: { producto_id: r.producto_id },
      update: { $set: { sugeridos: r.sugeridos.slice(0, MAX_SUGERIDOS), fecha_calculo: ahora, origen: 'pedidos' } },
      upsert: true,
    },
  }));
  if (ops.length) await Recommendation.bulkWrite(ops);
  await Recommendation.deleteMany({ producto_id: { $nin: resultado.map((r) => r.producto_id) } });
  return { actualizadas: ops.length, pedidos_analizados: pedidos.length, origen };
}

/** Hasta 3 productos sugeridos y disponibles para un producto (GET /api/productos/:id/sugerencias). */
export async function sugerir(productoId, ahora = new Date()) {
  if (!(await funcionActiva('recomendaciones'))) return [];
  const base = await Product.findById(productoId).select('categoria_id').lean();
  if (!base) return [];

  const rec = await Recommendation.findOne({ producto_id: productoId }).lean();
  const ids = (rec?.sugeridos ?? []).map((s) => String(s.producto_id));
  let sugeridos = ids.length ? await Product.find({ _id: { $in: ids }, activo: true, disponible: true }).select(CAMPOS_PUBLICOS) : [];
  sugeridos.sort((a, b) => ids.indexOf(String(a._id)) - ids.indexOf(String(b._id)));

  if (sugeridos.length < MAX_SUGERIDOS) {
    // Respaldo: más vendidos de la categoría complementaria (o de otras categorías) en los últimos 30 días.
    const categoria = await Category.findById(base.categoria_id).select('slug').lean();
    const slugComp = env.CATEGORIAS_COMPLEMENTARIAS[categoria?.slug];
    const comp = slugComp ? await Category.findOne({ slug: slugComp }).select('_id').lean() : null;
    const hoy = hoyLocal(ahora);
    const top = await masVendidos({ desde: sumarDias(hoy, -30), hasta: hoy, limite: 30, ...(comp ? { categoria: String(comp._id) } : {}) });
    const excluir = new Set([String(productoId), ...sugeridos.map((s) => String(s._id))]);
    const candidatos = top.productos.map((p) => p.producto_id).filter((id) => !excluir.has(id));
    if (candidatos.length) {
      const extra = await Product.find({
        _id: { $in: candidatos },
        activo: true,
        disponible: true,
        ...(comp ? {} : { categoria_id: { $ne: base.categoria_id } }),
      }).select(CAMPOS_PUBLICOS);
      extra.sort((a, b) => candidatos.indexOf(String(a._id)) - candidatos.indexOf(String(b._id)));
      sugeridos = [...sugeridos, ...extra].slice(0, MAX_SUGERIDOS);
    }
  }
  return sugeridos.slice(0, MAX_SUGERIDOS).map((p) => p.toJSON());
}
