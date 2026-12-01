// Límite de peticiones por IP (TRD 5). El bloqueo por usuario tras 3 intentos lo maneja AuthService.
import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

function limite(ventanaMin, max, mensaje) {
  return rateLimit({
    windowMs: ventanaMin * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) =>
      res.status(429).json({ error: { codigo: 'DEMASIADAS_PETICIONES', mensaje } }),
  });
}

export const limiteLogin = limite(15, 20, 'Demasiados intentos desde esta conexión. Intenta en unos minutos.');
export const limitePedidos = limite(10, 20, 'Demasiados pedidos seguidos. Intenta en unos minutos.');
export const limiteEventos = limite(1, 120, 'Demasiados eventos.');
export const limiteAsistente = limite(1, 15, 'Demasiadas preguntas seguidas al asistente. Espera un momento.');
