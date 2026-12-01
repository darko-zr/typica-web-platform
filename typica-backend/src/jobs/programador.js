// Tareas programadas (TRD 4.4): cada domingo a las 23:00 (hora del negocio) se reentrena la predicción
// y se recalculan las sugerencias. Se revisa cada minuto; no depende de librerías externas.
import env from '../config/env.js';
import { partesLocales } from '../utils/tiempo.js';
import * as PrediccionService from '../services/PrediccionService.js';
import * as RecomendacionService from '../services/RecomendacionService.js';
import logger from '../utils/logger.js';
import { funcionActiva } from '../services/ConfiguracionService.js';

const TAREAS = [
  {
    nombre: 'entrenar_prediccion',
    cuando: (p) => p.diaSemana === 0 && p.hora === '23:00',
    activa: () => funcionActiva('prediccion'),
    ejecutar: () => PrediccionService.entrenar({ usarRespaldo: true }),
  },
  {
    nombre: 'recalcular_recomendaciones',
    cuando: (p) => p.diaSemana === 0 && p.hora === '23:30',
    activa: () => funcionActiva('recomendaciones'),
    ejecutar: () => RecomendacionService.recalcular(),
  },
];

const ultimaEjecucion = new Map();

export async function revisar(ahora = new Date()) {
  const p = partesLocales(ahora);
  for (const t of TAREAS) {
    const clave = `${p.fecha} ${p.hora}`;
    if (!t.cuando(p) || ultimaEjecucion.get(t.nombre) === clave) continue;
    if (!(await t.activa().catch(() => false))) continue;
    ultimaEjecucion.set(t.nombre, clave);
    logger.info({ tarea: t.nombre }, 'Ejecutando tarea programada');
    try {
      const r = await t.ejecutar();
      logger.info({ tarea: t.nombre, resultado: r?.origen ?? r }, 'Tarea terminada');
    } catch (err) {
      logger.error({ tarea: t.nombre, err: err?.message }, 'Falló la tarea programada');
    }
  }
}

export function iniciar() {
  const id = setInterval(() => revisar().catch(() => {}), 60 * 1000);
  id.unref();
  return () => clearInterval(id);
}
