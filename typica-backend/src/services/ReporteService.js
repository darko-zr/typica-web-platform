// ReporteService: reportes y KPI del panel (RF-16, RF-17) según "Reglas de los reportes del panel" del PRD.
// Ventas = pedidos web entregados + ventas de caja importadas. Cada cifra separa web y caja.
import env from '../config/env.js';
import { Order, CashSale, Product, Category, AvailabilityLog, Promotion } from '../models/index.js';
import { FRANJAS, ESTADOS_PEDIDO } from '../config/constantes.js';
import { noEncontrado, reglaNegocio } from '../utils/errores.js';
import { aCentavos, aNumero } from '../utils/dinero.js';
import { rangoUtc, partesLocales, franjaDeMinutos, hoyLocal, sumarDias, lunesDeSemana, diasEntre } from '../utils/tiempo.js';

const TZ = () => env.TZ_NEGOCIO;
const nombreFranja = Object.fromEntries(FRANJAS.map((f) => [f.clave, f.nombre]));

export const TIPOS_REPORTE = ['ventas', 'mas_vendidos', 'franjas', 'ticket_promedio', 'agotados', 'promocion'];

function validarPeriodo(desde, hasta) {
  if (desde > hasta) throw reglaNegocio('PERIODO_INVALIDO', 'La fecha "desde" debe ser anterior o igual a "hasta"');
  if (diasEntre(desde, hasta) > 731) throw reglaNegocio('PERIODO_INVALIDO', 'El periodo máximo es de 2 años');
}

function variacion(actual, anterior) {
  if (!anterior) return null;
  return Math.round(((actual - anterior) / anterior) * 1000) / 10;
}

async function mapaProductos() {
  const [productos, categorias] = await Promise.all([
    Product.find().select('nombre categoria_id activo disponible').lean(),
    Category.find().select('nombre slug').lean(),
  ]);
  const cats = new Map(categorias.map((c) => [String(c._id), c]));
  return new Map(
    productos.map((p) => [
      String(p._id),
      { nombre: p.nombre, categoria_id: String(p.categoria_id), categoria: cats.get(String(p.categoria_id))?.nombre ?? '', disponible: p.disponible, activo: p.activo },
    ])
  );
}

/**
 * Filas unificadas de ventas en el periodo: { fecha, franja, producto_id, unidades, centavos, origen }.
 * Web: pedidos entregados (fecha = día de entrega; franja = hora de recojo). Caja: cash_sales.
 */
export async function filasVentas(desde, hasta, { origen = 'todos' } = {}) {
  const filas = [];
  if (origen !== 'caja') {
    const r = rangoUtc(desde, hasta);
    const web = await Order.aggregate([
      { $match: { estado: 'entregado', fecha_entrega: { $gte: r.inicio, $lt: r.fin } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: {
            fecha: { $dateToString: { format: '%Y-%m-%d', date: '$fecha_entrega', timezone: TZ() } },
            hora: { $hour: { date: '$hora_recojo', timezone: TZ() } },
            minuto: { $minute: { date: '$hora_recojo', timezone: TZ() } },
            producto_id: '$items.producto_id',
          },
          unidades: { $sum: '$items.cantidad' },
          monto: { $sum: { $multiply: ['$items.precio_unitario', '$items.cantidad'] } },
        },
      },
    ]);
    for (const w of web) {
      filas.push({
        fecha: w._id.fecha,
        franja: franjaDeMinutos(w._id.hora * 60 + w._id.minuto),
        producto_id: String(w._id.producto_id),
        unidades: w.unidades,
        centavos: aCentavos(w.monto),
        origen: 'web',
      });
    }
  }
  if (origen !== 'web') {
    const caja = await CashSale.find({ fecha: { $gte: desde, $lte: hasta } }).lean();
    for (const c of caja) {
      filas.push({ fecha: c.fecha, franja: c.franja, producto_id: String(c.producto_id), unidades: c.cantidad, centavos: aCentavos(c.monto), origen: 'caja' });
    }
  }
  return filas;
}

/** Pedidos web entregados por día local: { fecha: { pedidos, centavos } } */
async function pedidosPorDia(desde, hasta) {
  const r = rangoUtc(desde, hasta);
  const filas = await Order.aggregate([
    { $match: { estado: 'entregado', fecha_entrega: { $gte: r.inicio, $lt: r.fin } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$fecha_entrega', timezone: TZ() } }, pedidos: { $sum: 1 }, monto: { $sum: '$total' } } },
  ]);
  return new Map(filas.map((f) => [f._id, { pedidos: f.pedidos, centavos: aCentavos(f.monto) }]));
}

function clavePeriodo(fecha, agrupar) {
  if (agrupar === 'semana') return lunesDeSemana(fecha);
  if (agrupar === 'mes') return fecha.slice(0, 7);
  return fecha;
}

// ---------------------------------------------------------------- reportes

export async function ventas({ desde, hasta, agrupar = 'dia', origen = 'todos' }) {
  validarPeriodo(desde, hasta);
  const [filas, pedidos] = await Promise.all([filasVentas(desde, hasta, { origen }), origen === 'caja' ? new Map() : pedidosPorDia(desde, hasta)]);
  const series = new Map();
  const nueva = (periodo) => ({ periodo, web: { monto: 0, unidades: 0, pedidos: 0 }, caja: { monto: 0, unidades: 0 }, total: { monto: 0, unidades: 0 } });

  for (const f of filas) {
    const k = clavePeriodo(f.fecha, agrupar);
    if (!series.has(k)) series.set(k, nueva(k));
    const s = series.get(k);
    s[f.origen].monto += f.centavos;
    s[f.origen].unidades += f.unidades;
  }
  for (const [fecha, p] of pedidos) {
    const k = clavePeriodo(fecha, agrupar);
    if (!series.has(k)) series.set(k, nueva(k));
    series.get(k).web.pedidos += p.pedidos;
  }
  const totales = nueva('total');
  const lista = [...series.values()]
    .sort((a, b) => a.periodo.localeCompare(b.periodo))
    .map((s) => {
      s.total.monto = s.web.monto + s.caja.monto;
      s.total.unidades = s.web.unidades + s.caja.unidades;
      for (const o of ['web', 'caja', 'total']) {
        totales[o].monto += s[o].monto;
        totales[o].unidades += s[o].unidades;
      }
      totales.web.pedidos += s.web.pedidos;
      return s;
    });
  const aBs = (s) => ({
    ...s,
    web: { ...s.web, monto: aNumero(s.web.monto) },
    caja: { ...s.caja, monto: aNumero(s.caja.monto) },
    total: { ...s.total, monto: aNumero(s.total.monto) },
  });
  return { desde, hasta, agrupar, origen, series: lista.map(aBs), totales: aBs(totales) };
}

export async function masVendidos({ desde, hasta, categoria, limite = 10, origen = 'todos' }) {
  validarPeriodo(desde, hasta);
  const [filas, productos] = await Promise.all([filasVentas(desde, hasta, { origen }), mapaProductos()]);
  const acc = new Map();
  for (const f of filas) {
    const p = productos.get(f.producto_id);
    if (categoria && p?.categoria_id !== String(categoria)) continue;
    const a = acc.get(f.producto_id) ?? { producto_id: f.producto_id, nombre: p?.nombre ?? '(eliminado)', categoria: p?.categoria ?? '', unidades: 0, centavos: 0 };
    a.unidades += f.unidades;
    a.centavos += f.centavos;
    acc.set(f.producto_id, a);
  }
  const productosOrdenados = [...acc.values()]
    .sort((a, b) => b.unidades - a.unidades || b.centavos - a.centavos)
    .slice(0, limite)
    .map(({ centavos, ...r }, i) => ({ posicion: i + 1, ...r, monto: aNumero(centavos) }));
  return { desde, hasta, productos: productosOrdenados };
}

export async function franjas({ desde, hasta, producto, categoria, origen = 'todos' }) {
  validarPeriodo(desde, hasta);
  const [filas, productos] = await Promise.all([filasVentas(desde, hasta, { origen }), mapaProductos()]);
  const acc = new Map(FRANJAS.map((f) => [f.clave, { franja: f.clave, nombre: f.nombre, horario: `${f.desde}-${f.hasta}`, unidades: 0, centavos: 0 }]));
  for (const f of filas) {
    if (producto && f.producto_id !== String(producto)) continue;
    if (categoria && productos.get(f.producto_id)?.categoria_id !== String(categoria)) continue;
    const a = acc.get(f.franja);
    a.unidades += f.unidades;
    a.centavos += f.centavos;
  }
  const lista = [...acc.values()].map(({ centavos, ...r }) => ({ ...r, monto: aNumero(centavos) }));
  const pico = [...lista].sort((a, b) => b.unidades - a.unidades)[0];
  return { desde, hasta, franjas: lista, franja_pico: pico?.unidades ? pico.franja : null };
}

/** Ticket promedio: solo pedidos web (la caja importa totales por producto, no tickets). */
export async function ticketPromedio({ desde, hasta }) {
  validarPeriodo(desde, hasta);
  const porDia = await pedidosPorDia(desde, hasta);
  let pedidos = 0;
  let centavos = 0;
  for (const v of porDia.values()) {
    pedidos += v.pedidos;
    centavos += v.centavos;
  }
  return { desde, hasta, pedidos, monto: aNumero(centavos), ticket_promedio: pedidos ? aNumero(Math.round(centavos / pedidos)) : 0 };
}

export async function agotados({ desde, hasta }, ahora = new Date()) {
  validarPeriodo(desde, hasta);
  const r = rangoUtc(desde, hasta);
  const fin = r.fin < ahora ? r.fin : ahora;
  const [logs, productos] = await Promise.all([
    AvailabilityLog.find({ agotado_desde: { $lt: r.fin }, $or: [{ agotado_hasta: null }, { agotado_hasta: { $gt: r.inicio } }] }).lean(),
    mapaProductos(),
  ]);
  const acc = new Map();
  for (const l of logs) {
    const inicio = Math.max(l.agotado_desde.getTime(), r.inicio.getTime());
    const termino = Math.min((l.agotado_hasta ?? ahora).getTime(), fin.getTime());
    const k = String(l.producto_id);
    const a = acc.get(k) ?? { producto_id: k, nombre: productos.get(k)?.nombre ?? '(eliminado)', veces: 0, horas: 0, agotado_ahora: false };
    a.veces += 1;
    a.horas += Math.max(0, termino - inicio) / 3600000;
    if (!l.agotado_hasta) a.agotado_ahora = true;
    acc.set(k, a);
  }
  const lista = [...acc.values()].map((a) => ({ ...a, horas: Math.round(a.horas * 10) / 10 })).sort((a, b) => b.horas - a.horas);
  return { desde, hasta, productos: lista };
}

/** Rendimiento de una promoción: unidades de sus productos durante la vigencia vs. el mismo número de días antes. */
export async function promocion({ promocion_id }) {
  const promo = await Promotion.findById(promocion_id).lean();
  if (!promo) throw noEncontrado('La promoción no existe');
  const desde = partesLocales(promo.desde).fecha;
  const hastaPromo = partesLocales(promo.hasta).fecha;
  const hasta = hastaPromo < hoyLocal() ? hastaPromo : hoyLocal();
  const dias = Math.max(1, diasEntre(desde, hasta) + 1);
  const antesDesde = sumarDias(desde, -dias);
  const antesHasta = sumarDias(desde, -1);
  const ids = new Set(promo.producto_ids.map(String));

  const sumar = (filas) =>
    filas.filter((f) => ids.has(f.producto_id)).reduce((a, f) => ({ unidades: a.unidades + f.unidades, centavos: a.centavos + f.centavos }), { unidades: 0, centavos: 0 });
  const [durante, antes] = await Promise.all([filasVentas(desde, hasta).then(sumar), filasVentas(antesDesde, antesHasta).then(sumar)]);
  return {
    promocion: { id: String(promo._id), titulo: promo.titulo, desde, hasta: hastaPromo },
    durante: { desde, hasta, dias, unidades: durante.unidades, monto: aNumero(durante.centavos) },
    antes: { desde: antesDesde, hasta: antesHasta, dias, unidades: antes.unidades, monto: aNumero(antes.centavos) },
    variacion_unidades_pct: variacion(durante.unidades, antes.unidades),
  };
}

export async function pedidosEstado({ estado, fecha } = {}) {
  const dia = fecha ?? hoyLocal();
  const r = rangoUtc(dia, dia);
  const filas = await Order.aggregate([{ $match: { createdAt: { $gte: r.inicio, $lt: r.fin } } }, { $group: { _id: '$estado', n: { $sum: 1 } } }]);
  const conteo = Object.fromEntries(ESTADOS_PEDIDO.map((e) => [e, 0]));
  for (const f of filas) conteo[f._id] = f.n;
  const enCurso = await Order.countDocuments({ estado: { $in: ['pendiente', 'confirmado', 'listo'] } });
  return { fecha: dia, por_estado: estado ? { [estado]: conteo[estado] } : conteo, en_curso_ahora: enCurso };
}

async function metrica(nombre, desde, hasta) {
  if (nombre === 'ticket_promedio') return (await ticketPromedio({ desde, hasta })).ticket_promedio;
  if (nombre === 'pedidos') return (await ticketPromedio({ desde, hasta })).pedidos;
  const v = await ventas({ desde, hasta, agrupar: 'mes' });
  return nombre === 'unidades' ? v.totales.total.unidades : v.totales.total.monto;
}

export async function compararPeriodos({ periodo_a, periodo_b, metrica: nombre = 'ventas' }) {
  validarPeriodo(periodo_a.desde, periodo_a.hasta);
  validarPeriodo(periodo_b.desde, periodo_b.hasta);
  const [a, b] = await Promise.all([metrica(nombre, periodo_a.desde, periodo_a.hasta), metrica(nombre, periodo_b.desde, periodo_b.hasta)]);
  return { metrica: nombre, periodo_a: { ...periodo_a, valor: a }, periodo_b: { ...periodo_b, valor: b }, diferencia: Math.round((a - b) * 100) / 100, variacion_pct: variacion(a, b) };
}

/** KPI del dashboard (RF-16): cada KPI usa la misma definición que su reporte. */
export async function resumenKpi({ periodo = 'semana' } = {}, ahora = new Date()) {
  const hoy = hoyLocal(ahora);
  const ayer = sumarDias(hoy, -1);
  let desde;
  if (periodo === 'hoy') desde = hoy;
  else if (periodo === 'mes') desde = `${hoy.slice(0, 7)}-01`;
  else desde = lunesDeSemana(hoy);
  const dias = diasEntre(desde, hoy) + 1;
  const antDesde = periodo === 'mes' ? `${sumarDias(desde, -1).slice(0, 7)}-01` : sumarDias(desde, -(periodo === 'hoy' ? 1 : 7));
  const antHasta = sumarDias(antDesde, dias - 1);

  const [vHoy, vAyer, vPer, vAnt, ticket, ticketAnt, top, fr, pend, agot] = await Promise.all([
    ventas({ desde: hoy, hasta: hoy }),
    ventas({ desde: ayer, hasta: ayer }),
    ventas({ desde, hasta: hoy }),
    ventas({ desde: antDesde, hasta: antHasta }),
    ticketPromedio({ desde, hasta: hoy }),
    ticketPromedio({ desde: antDesde, hasta: antHasta }),
    masVendidos({ desde, hasta: hoy, limite: 1 }),
    franjas({ desde, hasta: hoy }),
    pedidosEstado({ fecha: hoy }),
    Product.find({ activo: true, disponible: false }).select('nombre').lean(),
  ]);
  return {
    periodo,
    desde,
    hasta: hoy,
    comparado_con: { desde: antDesde, hasta: antHasta },
    ventas_hoy: { monto: vHoy.totales.total.monto, web: vHoy.totales.web.monto, caja: vHoy.totales.caja.monto, variacion_pct: variacion(vHoy.totales.total.monto, vAyer.totales.total.monto) },
    ventas_periodo: { monto: vPer.totales.total.monto, unidades: vPer.totales.total.unidades, variacion_pct: variacion(vPer.totales.total.monto, vAnt.totales.total.monto) },
    pedidos_en_curso: pend.en_curso_ahora,
    pedidos_hoy: pend.por_estado,
    ticket_promedio: { monto: ticket.ticket_promedio, variacion_pct: variacion(ticket.ticket_promedio, ticketAnt.ticket_promedio) },
    producto_mas_vendido: top.productos[0] ?? null,
    franja_pico: fr.franja_pico ? { franja: fr.franja_pico, nombre: nombreFranja[fr.franja_pico] } : null,
    agotados_ahora: agot.map((p) => ({ producto_id: String(p._id), nombre: p.nombre })),
  };
}

export async function generar(tipo, filtros) {
  switch (tipo) {
    case 'ventas':
      return ventas(filtros);
    case 'mas_vendidos':
      return masVendidos(filtros);
    case 'franjas':
      return franjas(filtros);
    case 'ticket_promedio':
      return ticketPromedio(filtros);
    case 'agotados':
      return agotados(filtros);
    case 'promocion':
      if (!filtros.promocion_id) throw reglaNegocio('PARAMETRO_REQUERIDO', 'Indica promocion_id');
      return promocion(filtros);
    default:
      throw noEncontrado(`No existe el reporte ${tipo}`);
  }
}

// ---------------------------------------------------------------- CSV
// Separador ";" y decimales con coma, como espera Excel en español. BOM para que abra en UTF-8.

function celda(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v).replace('.', ',');
  const s = String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function aFilas(tipo, r) {
  switch (tipo) {
    case 'ventas':
      return [
        ['Periodo', 'Ventas web (Bs)', 'Unidades web', 'Pedidos web', 'Ventas caja (Bs)', 'Unidades caja', 'Total (Bs)', 'Unidades total'],
        ...r.series.map((s) => [s.periodo, s.web.monto, s.web.unidades, s.web.pedidos, s.caja.monto, s.caja.unidades, s.total.monto, s.total.unidades]),
      ];
    case 'mas_vendidos':
      return [['Posición', 'Producto', 'Categoría', 'Unidades', 'Monto (Bs)'], ...r.productos.map((p) => [p.posicion, p.nombre, p.categoria, p.unidades, p.monto])];
    case 'franjas':
      return [['Franja', 'Horario', 'Unidades', 'Monto (Bs)'], ...r.franjas.map((f) => [f.nombre, f.horario, f.unidades, f.monto])];
    case 'ticket_promedio':
      return [['Desde', 'Hasta', 'Pedidos', 'Monto (Bs)', 'Ticket promedio (Bs)'], [r.desde, r.hasta, r.pedidos, r.monto, r.ticket_promedio]];
    case 'agotados':
      return [['Producto', 'Veces agotado', 'Horas agotado', 'Agotado ahora'], ...r.productos.map((p) => [p.nombre, p.veces, p.horas, p.agotado_ahora ? 'Sí' : 'No'])];
    case 'promocion':
      return [
        ['Periodo', 'Desde', 'Hasta', 'Días', 'Unidades', 'Monto (Bs)'],
        ['Durante', r.durante.desde, r.durante.hasta, r.durante.dias, r.durante.unidades, r.durante.monto],
        ['Antes', r.antes.desde, r.antes.hasta, r.antes.dias, r.antes.unidades, r.antes.monto],
      ];
    default:
      return [];
  }
}

export function aCsv(tipo, resultado) {
  return '﻿' + aFilas(tipo, resultado).map((fila) => fila.map(celda).join(';')).join('\r\n') + '\r\n';
}

