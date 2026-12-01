// AuditoriaService: registro de auditoría encadenado con SHA-256.
// Cada entrada guarda el hash de la anterior (hash_prev). Si alguien modifica o borra una entrada
// directamente en la base de datos, verificarCadena() lo detecta.
import { AuditLog } from '../models/index.js';
import { sha256 } from '../utils/cifrado.js';
import logger from '../utils/logger.js';

export const HASH_GENESIS = '0'.repeat(64);
const CAMPOS_PROHIBIDOS = /clave|password|token|secreto|codigo|cookie|authorization/i;

/** JSON con claves ordenadas, para que el hash no dependa del orden de las propiedades. */
export function canonico(valor) {
  if (valor === null || valor === undefined) return 'null';
  if (valor instanceof Date) return JSON.stringify(valor.toISOString());
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`;
  if (typeof valor === 'object') {
    if (valor._bsontype === 'ObjectId') return JSON.stringify(String(valor));
    return `{${Object.keys(valor).sort().map((k) => `${JSON.stringify(k)}:${canonico(valor[k])}`).join(',')}}`;
  }
  return JSON.stringify(valor);
}

export function calcularHash(e) {
  return sha256(
    canonico({
      seq: e.seq,
      fecha: e.fecha,
      actor_id: e.actor_id ? String(e.actor_id) : null,
      actor_email: e.actor_email ?? null,
      actor_rol: e.actor_rol ?? null,
      accion: e.accion,
      recurso: e.recurso ?? null,
      recurso_id: e.recurso_id ?? null,
      resultado: e.resultado,
      detalles: e.detalles ?? {},
      ip: e.ip ?? null,
      user_agent: e.user_agent ?? null,
      hash_prev: e.hash_prev,
    })
  );
}

/** Quita de los detalles cualquier campo que parezca un secreto. */
function limpiarDetalles(detalles = {}) {
  const salida = {};
  for (const [k, v] of Object.entries(detalles)) {
    if (CAMPOS_PROHIBIDOS.test(k)) continue;
    salida[k] = v && typeof v === 'object' && !Array.isArray(v) ? limpiarDetalles(v) : v;
  }
  return salida;
}

export function contexto(req) {
  return { ip: req?.ip ?? null, user_agent: req?.get?.('user-agent')?.slice(0, 200) ?? null };
}

/**
 * Agrega una entrada. Nunca lanza error al llamador: si falla, se registra en los logs del servidor.
 * evento: { actor: {id,email,rol}, accion, recurso, recurso_id, resultado, detalles, ip, user_agent }
 */
export async function registrar(evento) {
  const base = {
    fecha: new Date(),
    actor_id: evento.actor?.id ?? null,
    actor_email: evento.actor?.email ?? null,
    actor_rol: evento.actor?.rol ?? null,
    accion: evento.accion,
    recurso: evento.recurso ?? null,
    recurso_id: evento.recurso_id ? String(evento.recurso_id) : null,
    resultado: evento.resultado ?? 'ok',
    detalles: limpiarDetalles(evento.detalles),
    ip: evento.ip ?? null,
    user_agent: evento.user_agent ?? null,
  };
  // Concurrencia optimista: si dos entradas toman el mismo número, el índice único rechaza una y se reintenta.
  for (let intento = 0; intento < 8; intento++) {
    try {
      const ultima = await AuditLog.findOne().sort({ seq: -1 }).select('seq hash').lean();
      const entrada = { ...base, seq: (ultima?.seq ?? 0) + 1, hash_prev: ultima?.hash ?? HASH_GENESIS };
      entrada.hash = calcularHash(entrada);
      await AuditLog.create(entrada);
      return entrada;
    } catch (err) {
      if (err?.code !== 11000) {
        logger.error({ err: err?.message, accion: evento.accion }, 'No se pudo registrar la auditoría');
        return null;
      }
    }
  }
  logger.error({ accion: evento.accion }, 'Auditoría: demasiados reintentos por concurrencia');
  return null;
}

export async function listar({ desde, hasta, actor, accion, resultado, pagina = 1, limite = 50 } = {}) {
  const filtro = {};
  if (desde || hasta) filtro.fecha = { ...(desde ? { $gte: desde } : {}), ...(hasta ? { $lt: hasta } : {}) };
  if (actor) filtro.actor_email = actor.toLowerCase();
  if (accion) filtro.accion = { $regex: `^${accion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` };
  if (resultado) filtro.resultado = resultado;
  const [total, entradas] = await Promise.all([
    AuditLog.countDocuments(filtro),
    AuditLog.find(filtro).sort({ seq: -1 }).skip((pagina - 1) * limite).limit(limite),
  ]);
  return { total, pagina, limite, entradas: entradas.map((e) => e.toJSON()) };
}

/** Recorre toda la cadena y comprueba números consecutivos, enlaces y hashes. */
export async function verificarCadena() {
  let anterior = { seq: 0, hash: HASH_GENESIS };
  let total = 0;
  const cursor = AuditLog.find().sort({ seq: 1 }).lean().cursor();
  for await (const e of cursor) {
    total++;
    if (e.seq !== anterior.seq + 1) return { ok: false, total, error: { seq: e.seq, motivo: `Falta la entrada ${anterior.seq + 1} (posible borrado)` } };
    if (e.hash_prev !== anterior.hash) return { ok: false, total, error: { seq: e.seq, motivo: 'El enlace con la entrada anterior no coincide' } };
    if (calcularHash(e) !== e.hash) return { ok: false, total, error: { seq: e.seq, motivo: 'El contenido fue modificado después de registrarse' } };
    anterior = e;
  }
  return { ok: true, total, ultimo_hash: anterior.hash };
}

function celda(v) {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportarCsv(filtros) {
  const { entradas } = await listar({ ...filtros, pagina: 1, limite: 10000 });
  const cab = ['seq', 'fecha', 'actor_email', 'actor_rol', 'accion', 'recurso', 'recurso_id', 'resultado', 'ip', 'detalles', 'hash'];
  const filas = entradas.map((e) => cab.map((c) => celda(c === 'fecha' ? new Date(e.fecha).toISOString() : e[c])).join(';'));
  return '﻿' + [cab.join(';'), ...filas].join('\r\n') + '\r\n';
}
