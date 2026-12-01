// Cliente HTTP hacia el servicio de IA (FastAPI). Contrato en docs/CONTRATO_SERVICIO_IA.md.
// El servicio de IA no tiene acceso a la base de datos: el Core API le envía solo datos agregados (TRD D-05).
import env from '../config/env.js';
import { servicioNoDisponible } from '../utils/errores.js';
import logger from '../utils/logger.js';

async function llamar(ruta, { method = 'POST', cuerpo, timeout = env.AI_TIMEOUT_MS } = {}) {
  const url = `${env.AI_SERVICE_URL.replace(/\/$/, '')}${ruta}`;
  let r;
  try {
    r = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json', ...(env.AI_SERVICE_TOKEN ? { authorization: `Bearer ${env.AI_SERVICE_TOKEN}` } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
  } catch (err) {
    logger.warn({ ruta, err: err?.name }, 'El servicio de IA no respondió');
    throw servicioNoDisponible('El servicio de IA no está disponible en este momento', 'IA_NO_DISPONIBLE');
  }
  if (!r.ok) {
    logger.warn({ ruta, status: r.status }, 'El servicio de IA respondió con error');
    throw servicioNoDisponible('El servicio de IA respondió con un error', 'IA_ERROR');
  }
  return r.json();
}

export const salud = () => llamar('/health', { method: 'GET', timeout: 4000 });
export const pronosticar = (cuerpo) => llamar('/forecast', { cuerpo, timeout: Math.max(env.AI_TIMEOUT_MS, 60000) });
export const recomendar = (cuerpo) => llamar('/recommendations', { cuerpo, timeout: Math.max(env.AI_TIMEOUT_MS, 30000) });
export const planificar = (cuerpo) => llamar('/assistant/plan', { cuerpo });
export const redactar = (cuerpo) => llamar('/assistant/answer', { cuerpo });
