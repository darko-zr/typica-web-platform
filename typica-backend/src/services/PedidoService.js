// PedidoService: registro del pedido (RF-08, RF-09, TRD 4.1) y cambios de estado (RF-14).
import mongoose from 'mongoose';
import env from '../config/env.js';
import { Order, Product, Customer, Counter } from '../models/index.js';
import { TRANSICIONES, PREFIJO_PEDIDO } from '../config/constantes.js';
import { AppError, conflicto, noEncontrado, reglaNegocio } from '../utils/errores.js';
import { aCentavos, aDecimal } from '../utils/dinero.js';
import { rangoUtc } from '../utils/tiempo.js';
import * as HorarioService from './HorarioService.js';
import * as WhatsAppService from './WhatsAppService.js';
import * as EventoService from './EventoService.js';
import * as Config from './ConfiguracionService.js';
import { agruparItems } from './ProductoService.js';
import logger from '../utils/logger.js';

export const VERSION_AVISO_PRIVACIDAD = '2026-11';

export function formatearNumero(seq) {
  return PREFIJO_PEDIDO + String(seq).padStart(4, '0');
}

/** Vista pública del pedido: sin teléfono ni datos internos. */
function vistaPublica(pedido) {
  const o = typeof pedido.toJSON === 'function' ? pedido.toJSON() : pedido;
  return {
    numero: o.numero,
    estado: o.estado,
    items: o.items,
    total: o.total,
    hora_recojo: o.hora_recojo,
    mensaje_whatsapp: o.mensaje_whatsapp,
    enlace_whatsapp: WhatsAppService.construirEnlace(o.mensaje_whatsapp),
    createdAt: o.createdAt,
  };
}

/**
 * Crea el pedido dentro de una transacción. Devuelve { pedido, creado }.
 * - Idempotency-Key repetida: devuelve el pedido existente (creado = false).
 * - Fuera de horario u hora inválida: 422.
 * - Algún producto agotado o inexistente: 409 con la lista, sin crear nada.
 */
export async function crear(datos, clave, ahora = new Date()) {
  if (!clave || clave.length < 8 || clave.length > 100) {
    throw reglaNegocio('IDEMPOTENCY_KEY_REQUERIDA', 'Falta la cabecera Idempotency-Key (8 a 100 caracteres)');
  }

  const existente = await Order.findOne({ idempotency_key: clave });
  if (existente) return { pedido: vistaPublica(existente), creado: false };

  // El super admin puede pausar los pedidos en línea.
  const config = await Config.obtener();
  if (!config.pedidos_habilitados) throw reglaNegocio('PEDIDOS_PAUSADOS', config.mensaje_pedidos_pausados);

  const hora_recojo = await HorarioService.validarHoraRecojo(datos.hora_recojo, ahora);

  const cantidades = agruparItems(datos.items);
  for (const [id, cantidad] of cantidades) {
    if (cantidad > env.PEDIDO_MAX_CANTIDAD) {
      throw reglaNegocio('CANTIDAD_EXCEDIDA', `Máximo ${env.PEDIDO_MAX_CANTIDAD} unidades por producto`, { producto_id: id, cantidad });
    }
  }

  const session = await mongoose.startSession();
  let creado;
  try {
    await session.withTransaction(async () => {
      const ids = [...cantidades.keys()];
      const productos = await Product.find({ _id: { $in: ids } }).session(session).lean();
      const porId = new Map(productos.map((p) => [String(p._id), p]));

      const noDisponibles = ids
        .map((id) => porId.get(id) ?? { _id: id, nombre: null, activo: false })
        .filter((p) => !p.activo || !p.disponible)
        .map((p) => ({ producto_id: String(p._id), nombre: p.nombre, motivo: p.nombre === null || !p.activo ? 'no_existe' : 'agotado' }));
      if (noDisponibles.length) {
        throw conflicto('PRODUCTO_NO_DISPONIBLE', 'Algunos productos ya no están disponibles', { productos: noDisponibles });
      }

      const items = ids.map((id) => {
        const p = porId.get(id);
        return { producto_id: p._id, nombre: p.nombre, cantidad: cantidades.get(id), precio_unitario: p.precio };
      });
      const totalCentavos = items.reduce((s, i) => s + aCentavos(i.precio_unitario) * i.cantidad, 0);

      const cliente = await Customer.findOneAndUpdate(
        { telefono: datos.telefono },
        {
          $set: { nombre: datos.nombre },
          $setOnInsert: {
            consentimiento: { aceptado: true, fecha: ahora, version_aviso: VERSION_AVISO_PRIVACIDAD },
            origen_utm: datos.utm ?? {},
          },
        },
        { upsert: true, returnDocument: 'after', session }
      );

      const contador = await Counter.findOneAndUpdate({ _id: 'pedido' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after', session });
      const numero = formatearNumero(contador.seq);
      const total = aDecimal(totalCentavos);
      const mensaje = WhatsAppService.construirMensaje({ numero, nombre: datos.nombre, items, total, hora_recojo });

      const [pedido] = await Order.create(
        [
          {
            numero,
            cliente_id: cliente._id,
            items,
            total,
            hora_recojo,
            estado: 'pendiente',
            historial_estados: [{ estado: 'pendiente', fecha: ahora, usuario_id: null }],
            origen_utm: datos.utm ?? {},
            ga_client_id: datos.ga_client_id ?? null,
            idempotency_key: clave,
            mensaje_whatsapp: mensaje,
          },
        ],
        { session }
      );
      creado = pedido;
    });
  } catch (err) {
    // Dos peticiones simultáneas con la misma clave: gana una y la otra devuelve el mismo pedido.
    if (err?.code === 11000 && err?.keyPattern?.idempotency_key) {
      const ya = await Order.findOne({ idempotency_key: clave });
      if (ya) return { pedido: vistaPublica(ya), creado: false };
    }
    throw err;
  } finally {
    await session.endSession();
  }
  return { pedido: vistaPublica(creado), creado: true };
}

export async function listar({ estado, desde, hasta, q, limite = 50 } = {}) {
  const filtro = {};
  if (estado?.length) filtro.estado = { $in: estado };
  if (desde || hasta) {
    const r = rangoUtc(desde ?? hasta, hasta ?? desde);
    filtro.createdAt = { $gte: r.inicio, $lt: r.fin };
  }
  if (q) filtro.numero = q.toUpperCase();
  const pedidos = await Order.find(filtro)
    .sort({ estado: 1, hora_recojo: 1, createdAt: -1 })
    .limit(limite)
    .populate('cliente_id', 'nombre telefono');
  // Pendientes y en curso primero, por hora de recojo.
  const prioridad = { pendiente: 0, confirmado: 1, listo: 2, entregado: 3, cancelado: 4 };
  return pedidos
    .map((p) => {
      const o = p.toJSON();
      o.cliente = o.cliente_id ? { id: o.cliente_id.id ?? o.cliente_id._id, nombre: o.cliente_id.nombre, telefono: o.cliente_id.telefono } : null;
      delete o.cliente_id;
      return o;
    })
    .sort((a, b) => prioridad[a.estado] - prioridad[b.estado] || new Date(a.hora_recojo) - new Date(b.hora_recojo));
}

export async function obtener(numero) {
  const p = await Order.findOne({ numero: numero.toUpperCase() }).populate('cliente_id', 'nombre telefono');
  if (!p) throw noEncontrado('El pedido no existe');
  const o = p.toJSON();
  o.cliente = o.cliente_id ? { nombre: o.cliente_id.nombre, telefono: o.cliente_id.telefono } : null;
  delete o.cliente_id;
  return o;
}

export function transicionValida(actual, nuevo) {
  return (TRANSICIONES[actual] ?? []).includes(nuevo);
}

/** Cambia el estado con registro en historial_estados. Transición inválida: 409. */
export async function cambiarEstado(numero, nuevo, usuarioId, ahora = new Date()) {
  const actual = await Order.findOne({ numero: numero.toUpperCase() });
  if (!actual) throw noEncontrado('El pedido no existe');
  if (!transicionValida(actual.estado, nuevo)) {
    throw conflicto('TRANSICION_INVALIDA', `No se puede pasar de ${actual.estado} a ${nuevo}`, {
      estado_actual: actual.estado,
      permitidos: TRANSICIONES[actual.estado],
    });
  }

  // Actualización condicional: si otro usuario cambió el estado al mismo tiempo, no se pisa.
  const cambios = { estado: nuevo };
  if (nuevo === 'entregado') cambios.fecha_entrega = ahora;
  const p = await Order.findOneAndUpdate(
    { _id: actual._id, estado: actual.estado },
    { $set: cambios, $push: { historial_estados: { estado: nuevo, fecha: ahora, usuario_id: usuarioId ?? null } } },
    { returnDocument: 'after' }
  );
  if (!p) throw new AppError(409, 'ESTADO_CAMBIADO', 'Otro usuario cambió el pedido. Recarga la bandeja.');

  if (nuevo === 'entregado') {
    EventoService.enviarCompra(p).catch((err) => logger.warn({ err: err?.message }, 'No se pudo enviar purchase a GA4'));
  }
  return p.toJSON();
}
