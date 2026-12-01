// EventoService: registro propio de eventos (RF-21) y envío de purchase a GA4 desde el servidor (TRD 4.5).
import env from '../config/env.js';
import { Event } from '../models/index.js';
import { aCentavos, aNumero } from '../utils/dinero.js';
import logger from '../utils/logger.js';

export async function registrar({ tipo, producto_id, sesion, datos, utm }) {
  await Event.create({ tipo, producto_id: producto_id ?? null, sesion: sesion ?? null, datos: datos ?? {}, utm: utm ?? {} });
}

/** Measurement Protocol de GA4: el transaction_id es el número del pedido. */
export async function enviarCompra(pedido) {
  if (!env.GA4_CONFIGURADO || !pedido.ga_client_id) return false;
  const url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(env.GA4_MEASUREMENT_ID)}&api_secret=${encodeURIComponent(env.GA4_API_SECRET)}`;
  const cuerpo = {
    client_id: pedido.ga_client_id,
    events: [
      {
        name: 'purchase',
        params: {
          transaction_id: pedido.numero,
          currency: 'BOB',
          value: aNumero(aCentavos(pedido.total)),
          items: pedido.items.map((i) => ({
            item_id: String(i.producto_id),
            item_name: i.nombre,
            price: aNumero(aCentavos(i.precio_unitario)),
            quantity: i.cantidad,
          })),
        },
      },
    ],
  };
  const r = await fetch(url, { method: 'POST', body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(5000) });
  if (!r.ok) logger.warn({ status: r.status }, 'GA4 respondió con error');
  return r.ok;
}
