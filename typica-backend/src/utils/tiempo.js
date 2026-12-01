// Utilidades de fecha y hora en la zona del negocio (America/La_Paz por defecto).
// Toda la lógica de horario usa la zona del negocio, nunca la hora del servidor (TRD D-04).
import env from '../config/env.js';
import { FRANJAS } from '../config/constantes.js';

const DIAS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const formateadores = new Map();

function formateador(tz) {
  if (!formateadores.has(tz)) {
    formateadores.set(
      tz,
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
        weekday: 'short',
      })
    );
  }
  return formateadores.get(tz);
}

/** Partes locales de un instante: { fecha:'YYYY-MM-DD', hora:'HH:mm', minutos, diaSemana } */
export function partesLocales(fecha = new Date(), tz = env.TZ_NEGOCIO) {
  const p = Object.fromEntries(formateador(tz).formatToParts(fecha).map((x) => [x.type, x.value]));
  const h = Number(p.hour);
  const m = Number(p.minute);
  return {
    anio: Number(p.year),
    mes: Number(p.month),
    dia: Number(p.day),
    fecha: `${p.year}-${p.month}-${p.day}`,
    hora: `${p.hour}:${p.minute}`,
    minutos: h * 60 + m,
    segundos: Number(p.second),
    diaSemana: DIAS[p.weekday],
  };
}

function desfaseMinutos(instante, tz) {
  const p = partesLocales(instante, tz);
  const comoUtc = Date.UTC(p.anio, p.mes - 1, p.dia, Math.floor(p.minutos / 60), p.minutos % 60, p.segundos);
  return Math.round((comoUtc - instante.getTime()) / 60000);
}

/** Convierte una fecha y hora locales del negocio a un instante (Date en UTC). */
export function localAUtc(fecha, hora = '00:00', tz = env.TZ_NEGOCIO) {
  const [a, mo, d] = fecha.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const estimado = Date.UTC(a, mo - 1, d, h, mi);
  const desfase = desfaseMinutos(new Date(estimado), tz);
  let resultado = estimado - desfase * 60000;
  // Corrección para zonas con cambio de horario (no aplica a Bolivia, pero se mantiene correcto).
  const desfase2 = desfaseMinutos(new Date(resultado), tz);
  if (desfase2 !== desfase) resultado = estimado - desfase2 * 60000;
  return new Date(resultado);
}

export function hoyLocal(ahora = new Date()) {
  return partesLocales(ahora).fecha;
}

export function sumarDias(fecha, n) {
  const [a, m, d] = fecha.split('-').map(Number);
  const x = new Date(Date.UTC(a, m - 1, d + n));
  return x.toISOString().slice(0, 10);
}

export function diaSemanaDeFecha(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

export function diasEntre(desde, hasta) {
  const [a1, m1, d1] = desde.split('-').map(Number);
  const [a2, m2, d2] = hasta.split('-').map(Number);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
}

/** Rango [inicio, fin) en UTC que cubre los días locales desde..hasta (ambos incluidos). */
export function rangoUtc(desde, hasta) {
  return { inicio: localAUtc(desde, '00:00'), fin: localAUtc(sumarDias(hasta, 1), '00:00') };
}

/** Lunes de la semana local que contiene la fecha. */
export function lunesDeSemana(fecha) {
  const dia = diaSemanaDeFecha(fecha);
  return sumarDias(fecha, dia === 0 ? -6 : 1 - dia);
}

export function horaAMinutos(hora) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

export function minutosAHora(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Franja horaria (mañana, mediodía, tarde) para un minuto del día. Antes de las 11:00 cuenta como mañana. */
export function franjaDeMinutos(min) {
  for (const f of FRANJAS) {
    if (min < horaAMinutos(f.hasta)) return f.clave;
  }
  return FRANJAS[FRANJAS.length - 1].clave;
}

export function franjaDeInstante(instante) {
  return franjaDeMinutos(partesLocales(instante).minutos);
}

export const REGEX_FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
