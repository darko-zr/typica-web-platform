// Normalización de texto para búsquedas y para emparejar nombres de productos en el CSV de caja.

export function normalizar(texto = '') {
  return String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const VARIANTES = { a: '[aáàä]', e: '[eéèë]', i: '[iíìï]', o: '[oóòö]', u: '[uúùü]', n: '[nñ]' };

/** Expresión regular que ignora mayúsculas y tildes ("cafe" encuentra "Café"). */
export function regexSinTildes(texto) {
  const base = escaparRegex(normalizar(texto));
  const patron = base.replace(/[aeioun]/g, (c) => VARIANTES[c]);
  return new RegExp(patron, 'i');
}

export function slugificar(texto) {
  return normalizar(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
