// ImportacionService: importación de ventas de caja desde CSV (RF-18).
//
// Columnas (la primera fila es el encabezado; separador "," o ";"):
//   fecha     YYYY-MM-DD o DD/MM/YYYY                      (obligatoria)
//   franja    manana | mediodia | tarde   — o bien —
//   hora      HH:mm (se convierte a franja)                (una de las dos)
//   producto  nombre exacto del menú o id del producto      (obligatoria)
//   cantidad  entero mayor o igual a 0                      (obligatoria)
//   monto     total en Bs de esa fila (opcional; si falta = precio actual × cantidad)
//
// Reimportar una fecha reemplaza todas sus filas (TRD 3, cash_sales).
import mongoose from 'mongoose';
import { parse } from 'csv-parse/sync';
import { CashSale, Product } from '../models/index.js';
import { CLAVES_FRANJA } from '../config/constantes.js';
import { reglaNegocio } from '../utils/errores.js';
import { normalizar } from '../utils/texto.js';
import { aCentavos, aDecimal } from '../utils/dinero.js';
import { franjaDeMinutos, horaAMinutos, REGEX_FECHA, REGEX_HORA } from '../utils/tiempo.js';

const MAX_FILAS = 50000;
const ALIAS = {
  fecha: ['fecha', 'dia', 'date'],
  franja: ['franja', 'turno'],
  hora: ['hora', 'time'],
  producto: ['producto', 'producto_id', 'articulo', 'item'],
  cantidad: ['cantidad', 'unidades', 'cant'],
  monto: ['monto', 'total', 'importe', 'monto_bs'],
};
const FRANJAS_TEXTO = { manana: 'manana', 'mañana': 'manana', mediodia: 'mediodia', tarde: 'tarde' };

function detectarSeparador(texto) {
  const primera = texto.split(/\r?\n/, 1)[0] ?? '';
  return (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ';' : ',';
}

function normalizarFecha(v) {
  const s = String(v ?? '').trim();
  if (REGEX_FECHA.test(s)) return s;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) {
    const f = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    return REGEX_FECHA.test(f) ? f : null;
  }
  return null;
}

function numero(v) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  // Acepta "1.234,50" y "1234.50".
  let s = String(v).trim().replace(/\s|Bs\.?/gi, '');
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/** Lee el CSV y devuelve { validas, errores } sin tocar la base de datos. */
export function leerCsv(texto, productos) {
  let registros;
  try {
    registros = parse(texto.replace(/^﻿/, ''), {
      delimiter: detectarSeparador(texto),
      columns: (enc) =>
        enc.map((h) => {
          const n = normalizar(h).replace(/\s+/g, '_');
          return Object.keys(ALIAS).find((k) => ALIAS[k].includes(n)) ?? n;
        }),
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
  } catch (err) {
    throw reglaNegocio('CSV_INVALIDO', `No se pudo leer el CSV: ${err.message}`);
  }
  if (!registros.length) throw reglaNegocio('CSV_VACIO', 'El archivo no tiene filas de datos');
  if (registros.length > MAX_FILAS) throw reglaNegocio('CSV_DEMASIADO_GRANDE', `Máximo ${MAX_FILAS} filas por archivo`);
  const columnas = Object.keys(registros[0]);
  const faltan = ['fecha', 'producto', 'cantidad'].filter((c) => !columnas.includes(c));
  if (faltan.length || (!columnas.includes('franja') && !columnas.includes('hora'))) {
    throw reglaNegocio('CSV_COLUMNAS', 'Faltan columnas. Se necesitan: fecha, franja (u hora), producto y cantidad', { encontradas: columnas, faltan });
  }

  const porNombre = new Map(productos.map((p) => [normalizar(p.nombre), p]));
  const porId = new Map(productos.map((p) => [String(p._id), p]));
  const validas = [];
  const errores = [];

  registros.forEach((r, i) => {
    const fila = i + 2; // +1 por el encabezado, +1 porque se cuenta desde 1
    const fecha = normalizarFecha(r.fecha);
    if (!fecha) return errores.push({ fila, error: `Fecha inválida: "${r.fecha ?? ''}"` });

    let franja = null;
    if (r.franja) franja = FRANJAS_TEXTO[normalizar(r.franja)] ?? (CLAVES_FRANJA.includes(normalizar(r.franja)) ? normalizar(r.franja) : null);
    else if (r.hora && REGEX_HORA.test(String(r.hora).padStart(5, '0'))) franja = franjaDeMinutos(horaAMinutos(String(r.hora).padStart(5, '0')));
    if (!franja) return errores.push({ fila, error: `Franja u hora inválida: "${r.franja ?? r.hora ?? ''}"` });

    const ref = String(r.producto ?? '').trim();
    const producto = (mongoose.isValidObjectId(ref) && porId.get(ref)) || porNombre.get(normalizar(ref));
    if (!producto) return errores.push({ fila, error: `Producto no encontrado en el menú: "${ref}"` });

    const cantidad = numero(r.cantidad);
    if (cantidad === null || Number.isNaN(cantidad) || cantidad < 0 || !Number.isInteger(cantidad)) {
      return errores.push({ fila, error: `Cantidad inválida: "${r.cantidad ?? ''}"` });
    }

    const monto = numero(r.monto);
    if (Number.isNaN(monto) || (monto !== null && monto < 0)) return errores.push({ fila, error: `Monto inválido: "${r.monto}"` });
    const centavos = monto === null ? aCentavos(producto.precio) * cantidad : Math.round(monto * 100);

    validas.push({ fecha, franja, producto_id: String(producto._id), cantidad, centavos });
  });
  return { validas, errores };
}

/** Agrupa filas repetidas (misma fecha, franja y producto) sumando cantidad y monto. */
export function agrupar(validas) {
  const m = new Map();
  for (const v of validas) {
    const k = `${v.fecha}|${v.franja}|${v.producto_id}`;
    const a = m.get(k) ?? { fecha: v.fecha, franja: v.franja, producto_id: v.producto_id, cantidad: 0, centavos: 0 };
    a.cantidad += v.cantidad;
    a.centavos += v.centavos;
    m.set(k, a);
  }
  return [...m.values()];
}

export async function importarVentas(texto, { archivo = 'ventas.csv', usuarioId } = {}) {
  const productos = await Product.find().select('nombre precio').lean();
  const { validas, errores } = leerCsv(texto, productos);
  const filas = agrupar(validas);
  if (!filas.length) {
    return { insertadas: 0, fechas: [], errores, mensaje: 'Ninguna fila válida para importar' };
  }
  const fechas = [...new Set(filas.map((f) => f.fecha))].sort();

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await CashSale.deleteMany({ fecha: { $in: fechas } }, { session });
      await CashSale.insertMany(
        filas.map((f) => ({
          fecha: f.fecha,
          franja: f.franja,
          producto_id: f.producto_id,
          cantidad: f.cantidad,
          monto: aDecimal(f.centavos),
          archivo_origen: archivo,
          importado_por: usuarioId ?? null,
        })),
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
  return { insertadas: filas.length, filas_leidas: validas.length + errores.length, fechas, desde: fechas[0], hasta: fechas.at(-1), errores };
}
