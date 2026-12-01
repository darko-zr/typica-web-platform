// HorarioService: horario por día, feriados y validación de la hora de recojo (RN-01, TRD 4.2).
import env from '../config/env.js';
import { BusinessHours } from '../models/index.js';
import { reglaNegocio } from '../utils/errores.js';
import { partesLocales, diaSemanaDeFecha, horaAMinutos, minutosAHora, localAUtc, sumarDias } from '../utils/tiempo.js';

// ---------- Funciones puras (se prueban sin base de datos)

/** Horario efectivo de una fecha a partir del documento de su día de la semana. Las excepciones mandan. */
export function horarioEfectivo(docDia, fecha) {
  const exc = docDia?.excepciones?.find((e) => e.fecha === fecha);
  if (exc) {
    if (exc.cerrado || !exc.apertura || !exc.cierre) return { abre: false, apertura: null, cierre: null, motivo: exc.motivo || 'Cerrado' };
    return { abre: true, apertura: exc.apertura, cierre: exc.cierre, motivo: exc.motivo || '' };
  }
  if (!docDia?.apertura || !docDia?.cierre) return { abre: false, apertura: null, cierre: null, motivo: '' };
  return { abre: true, apertura: docDia.apertura, cierre: docDia.cierre, motivo: '' };
}

export function estaAbiertoEn(horario, minutosAhora) {
  if (!horario.abre) return false;
  return minutosAhora >= horaAMinutos(horario.apertura) && minutosAhora < horaAMinutos(horario.cierre);
}

/**
 * Ventana válida de recojo para hoy: desde ahora + anticipación (redondeado a 5 min)
 * hasta cierre − margen. null si el local está cerrado o ya no hay ventana.
 */
export function ventanaRecojo(horario, minutosAhora, anticipacion = env.PEDIDO_MIN_ANTICIPACION_MIN, margen = env.PEDIDO_MARGEN_CIERRE_MIN) {
  if (!estaAbiertoEn(horario, minutosAhora)) return null;
  const desde = Math.ceil((Math.max(minutosAhora + anticipacion, horaAMinutos(horario.apertura))) / 5) * 5;
  const hasta = horaAMinutos(horario.cierre) - margen;
  if (desde > hasta) return null;
  return { desde: minutosAHora(desde), hasta: minutosAHora(hasta) };
}

/** Valida una hora "HH:mm" de recojo para hoy. Devuelve { ok, codigo, mensaje }. */
export function evaluarHoraRecojo(horario, minutosAhora, horaRecojo, anticipacion = env.PEDIDO_MIN_ANTICIPACION_MIN, margen = env.PEDIDO_MARGEN_CIERRE_MIN) {
  if (!estaAbiertoEn(horario, minutosAhora)) {
    return { ok: false, codigo: 'LOCAL_CERRADO', mensaje: 'El local está cerrado. Solo se aceptan pedidos dentro del horario de atención.' };
  }
  const v = ventanaRecojo(horario, minutosAhora, anticipacion, margen);
  if (!v) {
    return { ok: false, codigo: 'FUERA_DE_HORARIO', mensaje: 'Ya no se aceptan pedidos para hoy: el local está por cerrar.' };
  }
  const min = horaAMinutos(horaRecojo);
  if (min < minutosAhora + anticipacion || min > horaAMinutos(horario.cierre) - margen) {
    return {
      ok: false,
      codigo: 'HORA_RECOJO_INVALIDA',
      mensaje: `La hora de recojo debe estar entre las ${v.desde} y las ${v.hasta}.`,
      ventana: v,
    };
  }
  return { ok: true, ventana: v };
}

// ---------- Acceso a datos

async function docDelDia(diaSemana) {
  return BusinessHours.findOne({ dia_semana: diaSemana }).lean();
}

export async function horarioDeFecha(fecha) {
  return horarioEfectivo(await docDelDia(diaSemanaDeFecha(fecha)), fecha);
}

/** Estado actual del local para el sitio (RF-11). */
export async function estado(ahora = new Date()) {
  const p = partesLocales(ahora);
  const hoy = await horarioDeFecha(p.fecha);
  const abierto = estaAbiertoEn(hoy, p.minutos);
  const resultado = { abierto, hoy: { fecha: p.fecha, ...hoy }, hora_local: p.hora, ventana_recojo: ventanaRecojo(hoy, p.minutos) };

  if (!abierto) {
    // Próxima apertura en los siguientes 14 días.
    for (let i = 0; i < 14; i++) {
      const fecha = sumarDias(p.fecha, i);
      const h = i === 0 ? hoy : await horarioDeFecha(fecha);
      if (h.abre && (i > 0 || p.minutos < horaAMinutos(h.apertura))) {
        resultado.proxima_apertura = { fecha, hora: h.apertura };
        break;
      }
    }
  }
  return resultado;
}

/** Lanza 422 si la hora de recojo no es válida; si es válida devuelve el instante (Date). */
export async function validarHoraRecojo(horaRecojo, ahora = new Date()) {
  const p = partesLocales(ahora);
  const hoy = await horarioDeFecha(p.fecha);
  const r = evaluarHoraRecojo(hoy, p.minutos, horaRecojo);
  if (!r.ok) throw reglaNegocio(r.codigo, r.mensaje, r.ventana ? { ventana: r.ventana } : undefined);
  return localAUtc(p.fecha, horaRecojo);
}

export async function obtenerHorarios(ahora = new Date()) {
  const docs = await BusinessHours.find().sort({ dia_semana: 1 }).lean();
  const hoy = partesLocales(ahora).fecha;
  const semana = Array.from({ length: 7 }, (_, d) => {
    const doc = docs.find((x) => x.dia_semana === d);
    return { dia_semana: d, apertura: doc?.apertura ?? null, cierre: doc?.cierre ?? null };
  });
  const excepciones = docs
    .flatMap((d) => d.excepciones ?? [])
    .filter((e) => e.fecha >= hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { semana, excepciones };
}

/** Reemplaza el horario semanal y las excepciones (PUT /api/admin/horarios). */
export async function guardar({ semana, excepciones = [] }) {
  for (const d of semana) {
    if (d.apertura && d.cierre && horaAMinutos(d.apertura) >= horaAMinutos(d.cierre)) {
      throw reglaNegocio('HORARIO_INVALIDO', `En el día ${d.dia_semana} la apertura debe ser antes del cierre`);
    }
  }
  for (const e of excepciones) {
    if (!e.cerrado && (!e.apertura || !e.cierre || horaAMinutos(e.apertura) >= horaAMinutos(e.cierre))) {
      throw reglaNegocio('HORARIO_INVALIDO', `La excepción del ${e.fecha} necesita apertura antes del cierre, o marcarse como cerrado`);
    }
  }
  const operaciones = Array.from({ length: 7 }, (_, dia) => {
    const d = semana.find((x) => x.dia_semana === dia) ?? {};
    return {
      updateOne: {
        filter: { dia_semana: dia },
        update: {
          $set: {
            apertura: d.apertura || null,
            cierre: d.cierre || null,
            excepciones: excepciones.filter((e) => diaSemanaDeFecha(e.fecha) === dia),
          },
        },
        upsert: true,
      },
    };
  });
  await BusinessHours.bulkWrite(operaciones);
  return obtenerHorarios();
}
