// AsistenteService (RF-20, TRD 4.4): el modelo de lenguaje elige una consulta de un catálogo cerrado de 10;
// el Core API la valida y la ejecuta con ReporteService (las cifras nunca las calcula el modelo),
// y el modelo solo redacta la respuesta con los totales ya calculados. Nunca se envían datos personales.
import { z } from 'zod';
import env from '../config/env.js';
import { CLAVES_FRANJA, ESTADOS_PEDIDO } from '../config/constantes.js';
import { servicioNoDisponible } from '../utils/errores.js';
import { hoyLocal, sumarDias, lunesDeSemana, REGEX_FECHA } from '../utils/tiempo.js';
import { regexSinTildes } from '../utils/texto.js';
import { Product, Category, Promotion } from '../models/index.js';
import * as Reportes from './ReporteService.js';
import * as Prediccion from './PrediccionService.js';
import * as ai from './aiClient.js';
import { funcionActiva } from './ConfiguracionService.js';

const fecha = z.string().regex(REGEX_FECHA, 'Formato YYYY-MM-DD');
const periodo = { desde: fecha, hasta: fecha };
const textoCorto = z.string().min(1).max(80);

// Si faltan fechas se usa la semana actual (lunes a hoy).
function conPeriodo(p) {
  const hoy = hoyLocal();
  return { ...p, desde: p.desde ?? lunesDeSemana(hoy), hasta: p.hasta ?? hoy };
}

async function idProducto(nombre) {
  if (!nombre) return undefined;
  const p = await Product.findOne({ nombre: regexSinTildes(nombre) }).select('_id').lean();
  return p ? String(p._id) : null;
}
async function idCategoria(nombre) {
  if (!nombre) return undefined;
  const c = await Category.findOne({ nombre: regexSinTildes(nombre) }).select('_id').lean();
  return c ? String(c._id) : null;
}

export const CATALOGO = {
  ventas_periodo: {
    descripcion: 'Monto y unidades vendidas en un periodo, por día, semana o mes, de la web, de caja o de ambos.',
    parametros: z.object({ ...periodo, agrupar: z.enum(['dia', 'semana', 'mes']).default('dia'), origen: z.enum(['web', 'caja', 'todos']).default('todos') }).partial({ desde: true, hasta: true }),
    ejecutar: (p) => Reportes.ventas(conPeriodo(p)),
  },
  mas_vendidos: {
    descripcion: 'Productos más vendidos en un periodo, opcionalmente de una categoría (por nombre).',
    parametros: z.object({ ...periodo, categoria: textoCorto.optional(), limite: z.number().int().min(1).max(20).default(5) }).partial({ desde: true, hasta: true }),
    ejecutar: async (p) => Reportes.masVendidos({ ...conPeriodo(p), categoria: (await idCategoria(p.categoria)) ?? undefined }),
  },
  ventas_por_franja: {
    descripcion: 'Unidades y monto por franja horaria (mañana, mediodía, tarde), de un producto o categoría (por nombre).',
    parametros: z.object({ ...periodo, producto: textoCorto.optional(), categoria: textoCorto.optional() }).partial({ desde: true, hasta: true }),
    ejecutar: async (p) => Reportes.franjas({ ...conPeriodo(p), producto: (await idProducto(p.producto)) ?? undefined, categoria: (await idCategoria(p.categoria)) ?? undefined }),
  },
  ticket_promedio: {
    descripcion: 'Ticket promedio de los pedidos web entregados en un periodo.',
    parametros: z.object(periodo).partial(),
    ejecutar: (p) => Reportes.ticketPromedio(conPeriodo(p)),
  },
  pedidos_estado: {
    descripcion: 'Cantidad de pedidos por estado en una fecha (por defecto hoy).',
    parametros: z.object({ estado: z.enum(ESTADOS_PEDIDO).optional(), fecha: fecha.optional() }),
    ejecutar: (p) => Reportes.pedidosEstado(p),
  },
  productos_agotados: {
    descripcion: 'Veces y horas que cada producto estuvo agotado en un periodo.',
    parametros: z.object(periodo).partial(),
    ejecutar: (p) => Reportes.agotados(conPeriodo(p)),
  },
  rendimiento_promocion: {
    descripcion: 'Unidades de los productos de una promoción durante su vigencia frente al mismo número de días antes. Sin título, usa la promoción más reciente.',
    parametros: z.object({ promocion: textoCorto.optional() }),
    ejecutar: async (p) => {
      const promo = p.promocion
        ? await Promotion.findOne({ titulo: regexSinTildes(p.promocion) }).sort({ desde: -1 }).lean()
        : await Promotion.findOne({ desde: { $lte: new Date() } }).sort({ desde: -1 }).lean();
      if (!promo) return { sin_datos: true, mensaje: 'No se encontró la promoción' };
      return Reportes.promocion({ promocion_id: String(promo._id) });
    },
  },
  comparar_periodos: {
    descripcion: 'Compara una métrica (ventas, unidades, pedidos, ticket_promedio) entre dos periodos.',
    parametros: z.object({ periodo_a: z.object(periodo), periodo_b: z.object(periodo), metrica: z.enum(['ventas', 'unidades', 'pedidos', 'ticket_promedio']).default('ventas') }),
    ejecutar: (p) => Reportes.compararPeriodos(p),
  },
  kpi_resumen: {
    descripcion: 'KPI del dashboard: ventas, pedidos en curso, ticket promedio, más vendido, franja pico y agotados.',
    parametros: z.object({ periodo: z.enum(['hoy', 'semana', 'mes']).default('semana') }),
    ejecutar: (p) => Reportes.resumenKpi(p),
  },
  prediccion_demanda: {
    descripcion: 'Demanda esperada por día y franja para los próximos 7 días, de un producto o categoría (por nombre).',
    parametros: z.object({ producto: textoCorto.optional(), categoria: textoCorto.optional(), fecha: fecha.optional(), franja: z.enum(CLAVES_FRANJA).optional() }),
    ejecutar: async (p) => Prediccion.consultar({ ...p, producto: (await idProducto(p.producto)) ?? undefined, categoria: (await idCategoria(p.categoria)) ?? undefined }),
  },
};

/** Catálogo serializado para el servicio de IA (nombre, descripción y esquema de parámetros en JSON Schema). */
export function catalogoParaIA() {
  return Object.entries(CATALOGO).map(([nombre, c]) => ({ nombre, descripcion: c.descripcion, parametros: z.toJSONSchema(c.parametros) }));
}

const RESPUESTA_FUERA = 'Solo puedo responder preguntas sobre ventas, productos, pedidos, franjas horarias, promociones y la predicción de demanda de Typica.';

/** Valida el plan devuelto por el modelo. Devuelve { ok, consulta, parametros } o { ok:false, error }. */
export function validarPlan(plan) {
  if (!plan || typeof plan !== 'object') return { ok: false, error: 'El plan no es un objeto JSON' };
  if (plan.consulta === null || plan.consulta === 'ninguna') return { ok: false, fuera: true, error: 'Fuera del catálogo' };
  const def = CATALOGO[plan.consulta];
  if (!def) return { ok: false, error: `La consulta "${plan.consulta}" no existe en el catálogo` };
  const r = def.parametros.safeParse(plan.parametros ?? {});
  if (!r.success) return { ok: false, error: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
  return { ok: true, consulta: plan.consulta, parametros: r.data };
}

function periodoTexto(parametros, resultado) {
  const d = resultado?.desde ?? parametros.desde;
  const h = resultado?.hasta ?? parametros.hasta;
  if (d && h) return d === h ? d : `${d} a ${h}`;
  return parametros.fecha ?? hoyLocal();
}

const RUTA_REPORTE = {
  ventas_periodo: '/admin/reportes?tipo=ventas',
  mas_vendidos: '/admin/reportes?tipo=mas_vendidos',
  ventas_por_franja: '/admin/reportes?tipo=franjas',
  ticket_promedio: '/admin/reportes?tipo=ticket_promedio',
  pedidos_estado: '/admin/pedidos',
  productos_agotados: '/admin/reportes?tipo=agotados',
  rendimiento_promocion: '/admin/reportes?tipo=promocion',
  comparar_periodos: '/admin/reportes?tipo=ventas',
  kpi_resumen: '/admin/dashboard',
  prediccion_demanda: '/admin/prediccion',
};

export async function responder(mensaje) {
  if (!(await funcionActiva('asistente'))) throw servicioNoDisponible('El asistente está desactivado (FEATURE_ASISTENTE)', 'FUNCION_DESACTIVADA');
  const contexto = { hoy: hoyLocal(), inicio_semana: lunesDeSemana(hoyLocal()), ayer: sumarDias(hoyLocal(), -1), moneda: 'Bs', franjas: CLAVES_FRANJA };
  const catalogo = catalogoParaIA();

  // Paso 1 y 2: plan + validación, con un segundo intento si el primero no es válido.
  let validado = validarPlan(await ai.planificar({ mensaje, catalogo, contexto }));
  if (!validado.ok && !validado.fuera) {
    validado = validarPlan(await ai.planificar({ mensaje, catalogo, contexto, error_previo: validado.error }));
  }
  if (!validado.ok) {
    return {
      texto: `${RESPUESTA_FUERA} Por ejemplo: "¿Cuánto vendimos esta semana?", "¿Qué se vende más en la mañana?" o "¿Cuántos cappuccinos esperamos vender el sábado?".`,
      consulta: null,
      parametros: null,
      periodo: null,
      datos: null,
      consultas_disponibles: Object.keys(CATALOGO),
    };
  }

  // Paso 3: la consulta se ejecuta con el mismo código que los reportes.
  const datos = await CATALOGO[validado.consulta].ejecutar(validado.parametros);

  // Paso 4: el modelo solo redacta con los totales agregados.
  const { texto } = await ai.redactar({ mensaje, consulta: validado.consulta, parametros: validado.parametros, resultado: datos, contexto });
  return {
    texto: String(texto ?? '').slice(0, 2000),
    consulta: validado.consulta,
    parametros: validado.parametros,
    periodo: periodoTexto(validado.parametros, datos),
    datos,
    enlace_reporte: RUTA_REPORTE[validado.consulta],
  };
}
