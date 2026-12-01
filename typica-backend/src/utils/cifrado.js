// Cifrado AES-256-GCM para guardar secretos (por ejemplo, el secreto 2FA) cifrados en la base de datos.
// Formato: v1:<iv base64>:<tag base64>:<datos base64>
import crypto from 'node:crypto';
import env from '../config/env.js';

export function cifrar(texto, clave = env.CLAVE_CIFRADO_BUFFER) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', clave, iv);
  const datos = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${datos.toString('base64')}`;
}

export function descifrar(paquete, clave = env.CLAVE_CIFRADO_BUFFER) {
  const [version, iv, tag, datos] = String(paquete).split(':');
  if (version !== 'v1') throw new Error('Formato de cifrado desconocido');
  const d = crypto.createDecipheriv('aes-256-gcm', clave, Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(datos, 'base64')), d.final()]).toString('utf8');
}

export const sha256 = (texto) => crypto.createHash('sha256').update(String(texto)).digest('hex');
