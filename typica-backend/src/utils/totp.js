// TOTP (RFC 6238) con HMAC-SHA1, 6 dígitos y pasos de 30 s: compatible con Google Authenticator,
// Microsoft Authenticator y Authy. Implementado con node:crypto, sin dependencias.
import crypto from 'node:crypto';

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const PASO_SEGUNDOS = 30;
export const DIGITOS = 6;

export function base32Codificar(buffer) {
  let bits = 0;
  let valor = 0;
  let salida = '';
  for (const byte of buffer) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += ALFABETO[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) salida += ALFABETO[(valor << (5 - bits)) & 31];
  return salida;
}

export function base32Decodificar(texto) {
  const limpio = texto.toUpperCase().replace(/=+$/, '').replace(/\s/g, '');
  let bits = 0;
  let valor = 0;
  const bytes = [];
  for (const c of limpio) {
    const i = ALFABETO.indexOf(c);
    if (i === -1) throw new Error('Secreto base32 inválido');
    valor = (valor << 5) | i;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Secreto aleatorio de 160 bits en base32. */
export function generarSecreto() {
  return base32Codificar(crypto.randomBytes(20));
}

export function pasoActual(ahora = Date.now()) {
  return Math.floor(ahora / 1000 / PASO_SEGUNDOS);
}

export function codigoParaPaso(secretoBase32, paso, digitos = DIGITOS) {
  const clave = base32Decodificar(secretoBase32);
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(paso));
  const hmac = crypto.createHmac('sha1', clave).update(contador).digest();
  const desplazamiento = hmac[hmac.length - 1] & 0x0f;
  const binario = (hmac.readUInt32BE(desplazamiento) & 0x7fffffff) % 10 ** digitos;
  return String(binario).padStart(digitos, '0');
}

/**
 * Verifica un código aceptando ±1 paso de desfase de reloj.
 * Rechaza códigos de pasos ya usados (ultimoPaso) para impedir que se reutilicen.
 * Devuelve { ok, paso }.
 */
export function verificar(secretoBase32, codigo, { ultimoPaso = -1, ahora = Date.now(), ventana = 1 } = {}) {
  const limpio = String(codigo ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(limpio)) return { ok: false };
  const actual = pasoActual(ahora);
  let reutilizado = false;
  for (let d = -ventana; d <= ventana; d++) {
    const paso = actual + d;
    const esperado = codigoParaPaso(secretoBase32, paso);
    if (!crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(limpio))) continue;
    if (paso <= ultimoPaso) reutilizado = true;
    else return { ok: true, paso };
  }
  return { ok: false, reutilizado };
}

export function urlOtpauth({ secreto, cuenta, emisor = 'Typica Super Admin' }) {
  const etiqueta = encodeURIComponent(`${emisor}:${cuenta}`);
  return `otpauth://totp/${etiqueta}?secret=${secreto}&issuer=${encodeURIComponent(emisor)}&algorithm=SHA1&digits=${DIGITOS}&period=${PASO_SEGUNDOS}`;
}
