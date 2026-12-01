// Utilidades para los horarios de las sucursales.
// Formato (provisional): [{ days: [1, 2, 3, 4, 5, 6], opens: '07:00', closes: '22:00' }]
// days: 0 = domingo … 6 = sábado. Si closes ≤ opens, el turno termina al día siguiente.

const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
// Orden de lectura: la semana empieza el lunes.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

// 'HH:MM' → minutos desde la medianoche. Horas 0–23 y minutos 0–59;
// '24:00' solo se admite como hora de cierre (allowEndOfDay).
function toMinutes(time, allowEndOfDay = false) {
  if (typeof time !== 'string') return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (allowEndOfDay && hours === 24 && minutes === 0) return 24 * 60
  return hours <= 23 && minutes <= 59 ? hours * 60 + minutes : null
}

// Un turno es válido si tiene días (0–6) y horas en formato HH:MM.
export function isValidShift(shift) {
  return (
    Array.isArray(shift?.days) &&
    shift.days.length > 0 &&
    shift.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    toMinutes(shift.opens) !== null &&
    toMinutes(shift.closes, true) !== null
  )
}

function formatTime(time) {
  const [hours, minutes] = time.split(':')
  return `${Number(hours)}:${minutes}`
}

// [1,2,3,4,5,6] → 'Lun - Sáb'; [1,3,5] → 'Lun, Mié, Vie'.
function formatDays(days) {
  const ordered = WEEK_ORDER.filter((day) => days.includes(day))
  const ranges = []

  ordered.forEach((day) => {
    const position = WEEK_ORDER.indexOf(day)
    const last = ranges.at(-1)
    if (last && WEEK_ORDER.indexOf(last.at(-1)) === position - 1) last.push(day)
    else ranges.push([day])
  })

  return ranges
    .map((range) =>
      range.length > 2
        ? `${DAY_LABELS[range[0]]} - ${DAY_LABELS[range.at(-1)]}`
        : range.map((day) => DAY_LABELS[day]).join(', '),
    )
    .join(', ')
}

// Filas listas para mostrar: [{ days: 'Lun - Sáb', hours: '7:00 - 22:00' }].
export function formatOpeningHours(openingHours) {
  return (openingHours ?? []).map((shift) => ({
    days: formatDays(shift.days),
    hours: `${formatTime(shift.opens)} - ${formatTime(shift.closes)}`,
  }))
}

// Día de la semana y minutos transcurridos en la zona horaria de la ciudad.
function localTime(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type) => parts.find((part) => part.type === type)?.value
  return {
    day: WEEKDAY_INDEX[get('weekday')],
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

// 'open' | 'closed', o null si no hay información suficiente para calcularlo
// (sin horario o sin zona horaria válida).
export function getOpenStatus(openingHours, timeZone, date = new Date()) {
  if (!openingHours?.length || !timeZone) return null

  let now
  try {
    now = localTime(date, timeZone)
  } catch {
    return null
  }
  const previousDay = (now.day + 6) % 7

  const isOpen = openingHours.some((shift) => {
    const opens = toMinutes(shift.opens)
    const closes = toMinutes(shift.closes, true)

    if (closes > opens) {
      return shift.days.includes(now.day) && now.minutes >= opens && now.minutes < closes
    }
    // Turno que cruza la medianoche.
    return (
      (shift.days.includes(now.day) && now.minutes >= opens) ||
      (shift.days.includes(previousDay) && now.minutes < closes)
    )
  })

  return isOpen ? 'open' : 'closed'
}
