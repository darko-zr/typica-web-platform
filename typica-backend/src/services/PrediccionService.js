// PrediccionService (RF-19, TRD 4.4): arma el conjunto de datos, llama a POST /forecast del servicio de IA
// y guarda el resultado en forecasts. Si el servicio de IA no responde en el entrenamiento programado,
// guarda el promedio de referencia calculado aquí (origen "referencia"), para que el panel siempre muestre algo.
import env from '../config/env.js';
import { Forecast, Product, Category, Promotion, AvailabilityLog, BusinessHours } from '../models/index.js';
import { FRANJAS, CLAVES_FRANJA } from '../config/constantes.js';
import { servicioNoDisponible, reglaNegocio } from '../utils/errores.js';
import { aCentavos, aNumero } from '../utils/dinero.js';
import { hoyLocal, sumarDias, diasEntre, diaSemanaDeFecha, localAUtc, horaAMinutos } from '../utils/tiempo.js';
import { filasVentas } from './ReporteService.js';
import { horarioEfectivo } from './HorarioService.js';
import * as ai from './aiClient.js';
import { funcionActiva } from './ConfiguracionService.js';
import logger from '../utils/logger.js';

const TOP_PRODUCTOS = 20;
const HORIZONTE_DIAS = 7;
const HISTORIA_MAX_DIAS = 728; // 104 semanas
let entrenando = false;

export function prediccionHabilitada() {
  return funcionActiva('prediccion');
}

/** Horas que el producto estuvo agotado dentro de una franja de una fecha. */
function horasAgotado(logs, fecha, franja) {
  const f = FRANJAS.find((x) => x.clave === franja);
  const ini = localAUtc(fecha, f.desde).getTime();
  const fin = localAUtc(fecha, f.hasta).getTime();
  let ms = 0;
  for (const l of logs) {
    const a = Math.max(ini, l.agotado_desde.getTime());
    const b = Math.min(fin, (l.agotado_hasta ?? new Date()).getTime());
    if (b > a) ms += b - a;
  }
  return Math.round((ms / 3600000) * 10) / 10;
}

function promoActiva(promos, ids, fecha) {
  const inicio = localAUtc(fecha, '12:00');
  return promos.some((p) => p.desde <= inicio && p.hasta >= inicio && p.producto_ids.some((id) => ids.has(String(id))));
}

/** Conjunto de datos para POST /forecast (contrato en docs/CONTRATO_SERVICIO_IA.md). */
export async function construirConjunto(ahora = new Date()) {
  const hoy = hoyLocal(ahora);
  const ayer = sumarDias(hoy, -1);
  const desde = sumarDias(hoy, -HISTORIA_MAX_DIAS);

  const [filas, productos, categorias, promos, logs, horarios] = await Promise.all([
    filasVentas(desde, ayer),
    Product.find().select('nombre precio categoria_id activo').lean(),
    Category.find().select('nombre').lean(),
    Promotion.find({ hasta: { $gte: localAUtc(desde) } }).lean(),
    AvailabilityLog.find({ $or: [{ agotado_hasta: null }, { agotado_hasta: { $gte: localAUtc(desde) } }] }).lean(),
    BusinessHours.find().lean(),
  ]);
  const prodPorId = new Map(productos.map((p) => [String(p._id), p]));

  // Los 20 productos más vendidos se predicen por producto; el resto, agrupado por categoría.
  const unidadesPorProducto = new Map();
  for (const f of filas) unidadesPorProducto.set(f.producto_id, (unidadesPorProducto.get(f.producto_id) ?? 0) + f.unidades);
  const top = new Set(
    [...unidadesPorProducto.entries()]
      .filter(([id]) => prodPorId.get(id)?.activo)
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_PRODUCTOS)
      .map(([id]) => id)
  );

  const serie = new Map(); // clave|fecha|franja -> fila
  const claves = new Map(); // clave -> { tipo, clave, ids:Set, precio }
  const claveDe = (productoId) => {
    if (top.has(productoId)) return { tipo: 'producto', clave: productoId };
    const cat = String(prodPorId.get(productoId)?.categoria_id ?? 'sin_categoria');
    return { tipo: 'categoria', clave: cat };
  };
  for (const p of productos) {
    const k = claveDe(String(p._id));
    if (!claves.has(k.clave)) claves.set(k.clave, { ...k, ids: new Set(), precios: [] });
    const c = claves.get(k.clave);
    c.ids.add(String(p._id));
    if (p.activo) c.precios.push(aCentavos(p.precio));
  }

  const fechasConVentas = new Set(filas.map((f) => f.fecha));
  for (const f of filas) {
    const k = claveDe(f.producto_id).clave;
    const id = `${k}|${f.fecha}|${f.franja}`;
    serie.set(id, (serie.get(id) ?? 0) + f.unidades);
  }

  const precioDe = (c) => (c.precios.length ? aNumero(Math.round(c.precios.reduce((a, b) => a + b, 0) / c.precios.length)) : 0);
  const excepciones = horarios.flatMap((h) => h.excepciones ?? []);
  const esFeriado = (fecha) => excepciones.some((e) => e.fecha === fecha);
  const logsPorClave = (c) => logs.filter((l) => c.ids.has(String(l.producto_id)));

  // Historial: solo días en que el local vendió algo; los ceros cuentan dentro de esos días.
  const historial = [];
  const fechas = [...fechasConVentas].sort();
  for (const c of claves.values()) {
    const lc = logsPorClave(c);
    for (const fecha of fechas) {
      for (const franja of CLAVES_FRANJA) {
        historial.push({
          tipo: c.tipo,
          clave: c.clave,
          fecha,
          dia_semana: diaSemanaDeFecha(fecha),
          franja,
          unidades: serie.get(`${c.clave}|${fecha}|${franja}`) ?? 0,
          precio: precioDe(c),
          promocion_activa: promoActiva(promos, c.ids, fecha),
          horas_agotado: lc.length ? horasAgotado(lc, fecha, franja) : 0,
          feriado: esFeriado(fecha),
        });
      }
    }
  }

  // Fechas a predecir: próximos 7 días en que el local abre, solo franjas dentro del horario.
  const futuras = [];
  for (let i = 0; i < HORIZONTE_DIAS; i++) {
    const fecha = sumarDias(hoy, i);
    const doc = horarios.find((h) => h.dia_semana === diaSemanaDeFecha(fecha));
    const h = horarioEfectivo(doc, fecha);
    if (!h.abre) continue;
    for (const f of FRANJAS) {
      if (horaAMinutos(f.hasta) <= horaAMinutos(h.apertura) || horaAMinutos(f.desde) >= horaAMinutos(h.cierre)) continue;
      for (const c of claves.values()) {
        if (!c.precios.length) continue; // sin productos activos
        futuras.push({ tipo: c.tipo, clave: c.clave, fecha, dia_semana: diaSemanaDeFecha(fecha), franja: f.clave, precio: precioDe(c), promocion_activa: promoActiva(promos, c.ids, fecha), feriado: esFeriado(fecha) });
      }
    }
  }

  const semanas = fechas.length ? Math.floor(diasEntre(fechas[0], fechas.at(-1)) / 7) + 1 : 0;
  const nombres = Object.fromEntries([
    ...productos.map((p) => [String(p._id), p.nombre]),
    ...categorias.map((c) => [String(c._id), `Categoría: ${c.nombre}`]),
  ]);
  return { historial, futuras, semanas, nombres, min_semanas: env.ML_MIN_SEMANAS };
}

/** Promedio de las mismas franjas y día de la semana de las últimas 4 semanas (referencia del PRD). */
export function referenciaLocal(historial, futuras) {
  const indice = new Map(historial.map((h) => [`${h.clave}|${h.fecha}|${h.franja}`, h.unidades]));
  return futuras.map((f) => {
    const valores = [7, 14, 21, 28].map((d) => indice.get(`${f.clave}|${sumarDias(f.fecha, -d)}|${f.franja}`)).filter((v) => v !== undefined);
    const esperado = valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : 0;
    const minimo = valores.length ? Math.min(...valores) : 0;
    const maximo = valores.length ? Math.max(...valores) : 0;
    return { tipo: f.tipo, clave: f.clave, fecha: f.fecha, franja: f.franja, esperado: Math.round(esperado * 10) / 10, minimo, maximo };
  });
}

function respuestaValida(r) {
  return r && ['modelo', 'referencia'].includes(r.origen) && Array.isArray(r.predicciones) && r.predicciones.every((p) => p.clave && p.fecha && CLAVES_FRANJA.includes(p.franja) && Number.isFinite(p.esperado));
}

async function guardar(datos, ahora) {
  const f = await Forecast.create({ fecha_entrenamiento: ahora, ...datos });
  // Se conservan las últimas 30 predicciones.
  const viejas = await Forecast.find().sort({ fecha_entrenamiento: -1, _id: -1 }).skip(30).select('_id').lean();
  if (viejas.length) await Forecast.deleteMany({ _id: { $in: viejas.map((v) => v._id) } });
  return f;
}

/**
 * Entrena con el servicio de IA. Con usarRespaldo=true (job semanal), si la IA falla guarda la referencia local.
 */
export async function entrenar({ usarRespaldo = false } = {}, ahora = new Date()) {
  if (!(await funcionActiva('prediccion'))) throw servicioNoDisponible('La predicción está desactivada (FEATURE_PREDICCION)', 'FUNCION_DESACTIVADA');
  if (entrenando) throw reglaNegocio('ENTRENAMIENTO_EN_CURSO', 'Ya hay un entrenamiento en curso');
  entrenando = true;
  try {
    const { historial, futuras, semanas, min_semanas } = await construirConjunto(ahora);
    if (!futuras.length) return guardar({ origen: 'referencia', semanas_usadas: semanas, predicciones: [] }, ahora);
    try {
      const r = await ai.pronosticar({ historial, futuras, min_semanas, horizonte_dias: HORIZONTE_DIAS, franjas: FRANJAS });
      if (!respuestaValida(r)) throw servicioNoDisponible('Respuesta inválida del servicio de IA', 'IA_RESPUESTA_INVALIDA');
      return guardar(
        {
          origen: r.origen,
          semanas_usadas: r.semanas_usadas ?? semanas,
          mae_modelo: r.mae_modelo ?? null,
          mae_referencia: r.mae_referencia ?? null,
          predicciones: r.predicciones.map((p) => ({ tipo: p.tipo, clave: String(p.clave), fecha: p.fecha, franja: p.franja, esperado: p.esperado, minimo: p.minimo ?? p.esperado, maximo: p.maximo ?? p.esperado })),
        },
        ahora
      );
    } catch (err) {
      if (!usarRespaldo) throw err;
      logger.warn({ err: err?.message }, 'Predicción: se guarda el promedio de referencia local');
      return guardar({ origen: 'referencia', semanas_usadas: semanas, predicciones: referenciaLocal(historial, futuras) }, ahora);
    }
  } finally {
    entrenando = false;
  }
}

/** POST /api/admin/predicciones/entrenar: verifica la IA y entrena en segundo plano (202). */
export async function lanzarEntrenamiento() {
  if (!(await funcionActiva('prediccion'))) throw servicioNoDisponible('La predicción está desactivada (FEATURE_PREDICCION)', 'FUNCION_DESACTIVADA');
  if (entrenando) throw reglaNegocio('ENTRENAMIENTO_EN_CURSO', 'Ya hay un entrenamiento en curso');
  await ai.salud();
  entrenar().catch((err) => logger.error({ err: err?.message }, 'Falló el entrenamiento a pedido'));
  return { estado: 'en_proceso', mensaje: 'Entrenamiento iniciado. Consulta la predicción en unos minutos.' };
}

export async function consultar({ producto, categoria, fecha, franja } = {}) {
  const f = await Forecast.findOne().sort({ fecha_entrenamiento: -1, _id: -1 }).lean();
  if (!f) return { disponible: false, mensaje: 'Todavía no hay predicciones. Importa ventas de caja y entrena el modelo.' };
  const [productos, categorias] = await Promise.all([Product.find().select('nombre').lean(), Category.find().select('nombre').lean()]);
  const nombres = new Map([...productos.map((p) => [String(p._id), p.nombre]), ...categorias.map((c) => [String(c._id), c.nombre])]);

  let lista = f.predicciones;
  if (producto) lista = lista.filter((p) => p.tipo === 'producto' && p.clave === String(producto));
  if (categoria) lista = lista.filter((p) => p.tipo === 'categoria' && p.clave === String(categoria));
  if (fecha) lista = lista.filter((p) => p.fecha === fecha);
  if (franja) lista = lista.filter((p) => p.franja === franja);

  return {
    disponible: true,
    origen: f.origen,
    etiqueta: f.origen === 'modelo' ? 'Modelo' : 'Referencia',
    fecha_entrenamiento: f.fecha_entrenamiento,
    semanas_usadas: f.semanas_usadas,
    mae_modelo: f.mae_modelo,
    mae_referencia: f.mae_referencia,
    predicciones: lista.map((p) => ({ ...p, nombre: nombres.get(p.clave) ?? '(sin nombre)' })),
  };
}
