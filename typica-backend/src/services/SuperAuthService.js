// SuperAuthService: acceso al portal Super Admin.
// - Contraseña + verificación en dos pasos (TOTP) obligatoria. La primera vez se activa con código QR.
// - 10 códigos de recuperación de un solo uso (se guardan como hash).
// - Tokens firmados con una clave distinta a la del panel (SUPER_JWT_SECRET) y audiencia propia.
// - Sesión máxima de SUPER_SESION_MAX_HORAS desde el inicio de sesión, aunque se renueve.
// - Bloqueo de SUPER_BLOQUEO_MIN minutos tras SUPER_MAX_INTENTOS fallos (contraseña o código).
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import env from '../config/env.js';
import { User } from '../models/index.js';
import { AppError, noAutorizado } from '../utils/errores.js';
import { cifrar, descifrar, sha256 } from '../utils/cifrado.js';
import * as totp from '../utils/totp.js';
import { hashearClave } from './AuthService.js';
import * as Auditoria from './AuditoriaService.js';

export const AUDIENCIA = 'typica-super';
const AUDIENCIA_2FA = 'typica-super-2fa';
const MENSAJE = 'Credenciales incorrectas';
const HASH_FICTICIO = bcrypt.hashSync('typica-super-ficticio', 10);

const firmar = (datos, opciones) => jwt.sign(datos, env.SUPER_JWT_SECRET, { algorithm: 'HS256', ...opciones });
const verificarJwt = (token, audience) => jwt.verify(token, env.SUPER_JWT_SECRET, { algorithms: ['HS256'], audience });

function actor(u) {
  return { id: String(u._id), email: u.email, rol: u.rol };
}

function perfil(u) {
  return {
    id: String(u._id),
    nombre: u.nombre,
    email: u.email,
    rol: u.rol,
    debe_cambiar_clave: u.debe_cambiar_clave,
    codigos_recuperacion_restantes: u.codigos_recuperacion?.length ?? 0,
    ultimo_acceso: u.ultimo_acceso,
  };
}

function errorBloqueo(hasta, ahora = new Date()) {
  const minutos = Math.ceil((hasta - ahora) / 60000);
  return new AppError(429, 'ACCESO_BLOQUEADO', `Acceso bloqueado por seguridad. Intenta de nuevo en ${minutos} minuto(s).`, { minutos_restantes: minutos });
}

/** Suma un fallo; al llegar al máximo bloquea la cuenta y cierra sus sesiones. Devuelve el error a lanzar. */
async function registrarFallo(u, motivo, ctx) {
  const ahora = new Date();
  const previos = u.bloqueado_hasta && u.bloqueado_hasta <= ahora ? 0 : u.intentos_fallidos;
  const intentos = previos + 1;
  if (intentos >= env.SUPER_MAX_INTENTOS) {
    const hasta = new Date(ahora.getTime() + env.SUPER_BLOQUEO_MIN * 60000);
    await User.updateOne({ _id: u._id }, { $set: { intentos_fallidos: 0, bloqueado_hasta: hasta, sesiones: [] } });
    await Auditoria.registrar({ actor: actor(u), accion: 'super.cuenta.bloqueada', recurso: 'usuario', recurso_id: u._id, resultado: 'fallo', detalles: { motivo }, ...ctx });
    return errorBloqueo(hasta, ahora);
  }
  await User.updateOne({ _id: u._id }, { $set: { intentos_fallidos: intentos, bloqueado_hasta: null } });
  await Auditoria.registrar({ actor: actor(u), accion: `super.${motivo}`, recurso: 'usuario', recurso_id: u._id, resultado: 'fallo', detalles: { intentos_restantes: env.SUPER_MAX_INTENTOS - intentos }, ...ctx });
  return noAutorizado(motivo === 'login.fallido' ? MENSAJE : 'Código incorrecto', motivo === 'login.fallido' ? 'CREDENCIALES_INVALIDAS' : 'CODIGO_INVALIDO', {
    intentos_restantes: env.SUPER_MAX_INTENTOS - intentos,
  });
}

// Un código ya usado no cuenta como intento fallido: se pide esperar el siguiente (cada 30 s).
function errorReutilizado(status) {
  return new AppError(status, 'CODIGO_YA_USADO', 'Ese código ya se usó. Espera a que tu app muestre el siguiente (cambia cada 30 segundos).');
}

function verificarBloqueo(u) {
  if (u.bloqueado_hasta && u.bloqueado_hasta > new Date()) throw errorBloqueo(u.bloqueado_hasta);
}

function generarCodigosRecuperacion() {
  const codigos = Array.from({ length: 10 }, () => {
    const t = crypto.randomBytes(5).toString('hex').toUpperCase();
    return `${t.slice(0, 5)}-${t.slice(5)}`;
  });
  return { codigos, hashes: codigos.map((c) => sha256(c)) };
}

async function crearSesion(u, inicio = Date.now()) {
  const restanteMs = inicio + env.SUPER_SESION_MAX_HORAS * 3600000 - Date.now();
  if (restanteMs <= 0) throw noAutorizado('La sesión alcanzó su duración máxima. Inicia sesión de nuevo.', 'SESION_EXPIRADA');
  const jti = crypto.randomUUID();
  const expira = new Date(Date.now() + restanteMs);
  const vigentes = (u.sesiones ?? []).filter((s) => s.expira > new Date()).slice(-4);
  await User.updateOne({ _id: u._id }, { $set: { sesiones: [...vigentes, { jti: sha256(jti), expira }] } });
  return {
    access_token: firmar({ sub: String(u._id), rol: u.rol, tipo: 'access' }, { audience: AUDIENCIA, expiresIn: env.SUPER_ACCESS_TTL }),
    refresh_token: firmar({ sub: String(u._id), jti, tipo: 'refresh', inicio }, { audience: AUDIENCIA, expiresIn: Math.floor(restanteMs / 1000) }),
    refresh_expira: expira,
  };
}

async function sesionCompleta(u, ctx, inicio) {
  await User.updateOne({ _id: u._id }, { $set: { intentos_fallidos: 0, bloqueado_hasta: null, ultimo_acceso: new Date(), ultimo_ip: ctx.ip ?? null } });
  const tokens = await crearSesion(u, inicio);
  return { usuario: perfil(u), ...tokens };
}

function token2fa(u) {
  return firmar({ sub: String(u._id), tipo: '2fa' }, { audience: AUDIENCIA_2FA, expiresIn: '5m' });
}

async function usuarioDeToken2fa(token) {
  let datos;
  try {
    datos = verificarJwt(token, AUDIENCIA_2FA);
  } catch {
    throw noAutorizado('El paso de verificación venció. Inicia sesión de nuevo.', 'TOKEN_2FA_INVALIDO');
  }
  const u = await User.findById(datos.sub);
  if (!u || !u.activo || u.rol !== 'superadmin') throw noAutorizado(MENSAJE, 'CREDENCIALES_INVALIDAS');
  verificarBloqueo(u);
  return u;
}

// ---------------------------------------------------------------- flujo de acceso

/** Paso 1: correo y contraseña. Devuelve { paso: '2fa' } o { paso: 'enrolar', qr, secreto } con un token temporal. */
export async function iniciarSesion(email, clave, ctx = {}) {
  const u = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (!u || !u.activo || u.rol !== 'superadmin') {
    await bcrypt.compare(clave, HASH_FICTICIO);
    await Auditoria.registrar({ accion: 'super.login.fallido', resultado: 'fallo', detalles: { email_intentado: String(email).slice(0, 120) }, ...ctx });
    throw noAutorizado(MENSAJE, 'CREDENCIALES_INVALIDAS');
  }
  verificarBloqueo(u);
  if (!(await bcrypt.compare(clave, u.password_hash))) throw await registrarFallo(u, 'login.fallido', ctx);

  if (u.totp?.activo) return { paso: '2fa', token_temporal: token2fa(u) };

  // Primera vez: se genera el secreto y se pide escanear el QR.
  const secreto = totp.generarSecreto();
  await User.updateOne({ _id: u._id }, { $set: { 'totp.pendiente_cifrado': cifrar(secreto) } });
  const otpauth = totp.urlOtpauth({ secreto, cuenta: u.email });
  return { paso: 'enrolar', token_temporal: token2fa(u), secreto, otpauth_url: otpauth, qr: await QRCode.toDataURL(otpauth, { margin: 1, width: 220 }) };
}

/** Paso 2 (primera vez): confirma el primer código, activa 2FA y entrega los códigos de recuperación. */
export async function activarDosPasos(tokenTemporal, codigo, ctx = {}) {
  const u = await usuarioDeToken2fa(tokenTemporal);
  if (u.totp?.activo) throw new AppError(409, '2FA_YA_ACTIVO', 'La verificación en dos pasos ya está activa');
  if (!u.totp?.pendiente_cifrado) throw noAutorizado('Inicia sesión de nuevo para generar el código QR', 'TOKEN_2FA_INVALIDO');
  const secreto = descifrar(u.totp.pendiente_cifrado);
  const r = totp.verificar(secreto, codigo);
  if (!r.ok) throw await registrarFallo(u, '2fa.fallido', ctx);

  const { codigos, hashes } = generarCodigosRecuperacion();
  await User.updateOne(
    { _id: u._id },
    { $set: { 'totp.secreto_cifrado': u.totp.pendiente_cifrado, 'totp.activo': true, 'totp.ultimo_paso': r.paso, 'totp.pendiente_cifrado': null, codigos_recuperacion: hashes } }
  );
  await Auditoria.registrar({ actor: actor(u), accion: 'super.2fa.activado', recurso: 'usuario', recurso_id: u._id, ...ctx });
  const sesion = await sesionCompleta(await User.findById(u._id), ctx);
  await Auditoria.registrar({ actor: actor(u), accion: 'super.login.ok', recurso: 'usuario', recurso_id: u._id, detalles: { metodo: 'totp' }, ...ctx });
  return { ...sesion, codigos_recuperacion: codigos };
}

/** Paso 2: código de la app autenticadora o un código de recuperación. */
export async function verificarDosPasos(tokenTemporal, { codigo, codigo_recuperacion }, ctx = {}) {
  const u = await usuarioDeToken2fa(tokenTemporal);
  if (!u.totp?.activo) throw noAutorizado('La verificación en dos pasos no está activa', 'TOKEN_2FA_INVALIDO');

  let metodo;
  if (codigo_recuperacion) {
    const h = sha256(String(codigo_recuperacion).trim().toUpperCase());
    const r = await User.updateOne({ _id: u._id, codigos_recuperacion: h }, { $pull: { codigos_recuperacion: h } });
    if (!r.modifiedCount) throw await registrarFallo(u, '2fa.fallido', ctx);
    metodo = 'codigo_recuperacion';
  } else {
    const r = totp.verificar(descifrar(u.totp.secreto_cifrado), codigo, { ultimoPaso: u.totp.ultimo_paso });
    if (r.reutilizado) throw errorReutilizado(401);
    // Se guarda el paso de forma condicional para que el mismo código no sirva dos veces.
    const ok = r.ok && (await User.updateOne({ _id: u._id, 'totp.ultimo_paso': { $lt: r.paso } }, { $set: { 'totp.ultimo_paso': r.paso } })).modifiedCount;
    if (!ok) throw await registrarFallo(u, '2fa.fallido', ctx);
    metodo = 'totp';
  }
  const actualizado = await User.findById(u._id);
  const sesion = await sesionCompleta(actualizado, ctx);
  await Auditoria.registrar({ actor: actor(u), accion: 'super.login.ok', recurso: 'usuario', recurso_id: u._id, detalles: { metodo }, ...ctx });
  return sesion;
}

/** Confirmación con código para acciones críticas (cabecera X-Codigo-2FA). */
export async function verificarPaso(usuarioId, codigo, ctx = {}) {
  const u = await User.findById(usuarioId);
  if (!u?.totp?.activo) throw noAutorizado();
  verificarBloqueo(u);
  if (!codigo) throw new AppError(403, 'CODIGO_2FA_REQUERIDO', 'Esta acción requiere confirmar con el código de tu app autenticadora');
  const r = totp.verificar(descifrar(u.totp.secreto_cifrado), codigo, { ultimoPaso: u.totp.ultimo_paso });
  if (r.reutilizado) throw errorReutilizado(403);
  const ok = r.ok && (await User.updateOne({ _id: u._id, 'totp.ultimo_paso': { $lt: r.paso } }, { $set: { 'totp.ultimo_paso': r.paso } })).modifiedCount;
  if (!ok) {
    const err = await registrarFallo(u, '2fa.confirmacion_fallida', ctx);
    if (err.status === 401) throw new AppError(403, 'CODIGO_2FA_INVALIDO', 'El código no es correcto', err.detalles);
    throw err;
  }
}

// ---------------------------------------------------------------- sesión

export async function renovar(refreshToken) {
  if (!refreshToken) throw noAutorizado('No hay sesión para renovar', 'SIN_REFRESH');
  let datos;
  try {
    datos = verificarJwt(refreshToken, AUDIENCIA);
  } catch {
    throw noAutorizado('La sesión venció. Inicia sesión de nuevo.', 'REFRESH_INVALIDO');
  }
  if (datos.tipo !== 'refresh') throw noAutorizado('Token inválido', 'REFRESH_INVALIDO');
  const u = await User.findById(datos.sub);
  if (!u || !u.activo || u.rol !== 'superadmin') throw noAutorizado();
  verificarBloqueo(u);
  const h = sha256(datos.jti);
  if (!u.sesiones.some((s) => s.jti === h)) {
    await User.updateOne({ _id: u._id }, { $set: { sesiones: [] } });
    await Auditoria.registrar({ actor: actor(u), accion: 'super.sesion.reutilizada', resultado: 'fallo', recurso: 'usuario', recurso_id: u._id });
    throw noAutorizado('La sesión ya fue usada. Inicia sesión de nuevo.', 'REFRESH_REUTILIZADO');
  }
  u.sesiones = u.sesiones.filter((s) => s.jti !== h);
  const tokens = await crearSesion(u, datos.inicio);
  return { usuario: perfil(u), ...tokens };
}

export async function cerrarSesion(refreshToken, ctx = {}) {
  if (!refreshToken) return;
  try {
    const datos = jwt.verify(refreshToken, env.SUPER_JWT_SECRET, { algorithms: ['HS256'], audience: AUDIENCIA, ignoreExpiration: true });
    await User.updateOne({ _id: datos.sub }, { $pull: { sesiones: { jti: sha256(datos.jti) } } });
    await Auditoria.registrar({ actor: { id: datos.sub, rol: 'superadmin' }, accion: 'super.logout', ...ctx });
  } catch {
    // token ilegible
  }
}

export async function obtenerPerfil(usuarioId) {
  const u = await User.findById(usuarioId);
  if (!u) throw noAutorizado();
  return perfil(u);
}

/** Verifica un access token del portal. Lo usan los middlewares. */
export function verificarAccess(token) {
  const datos = verificarJwt(token, AUDIENCIA);
  if (datos.tipo !== 'access') throw new Error('tipo');
  return datos;
}

export async function cambiarClave(usuarioId, actual, nueva, ctx = {}) {
  const u = await User.findById(usuarioId);
  if (!(await bcrypt.compare(actual, u.password_hash))) throw new AppError(400, 'CLAVE_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta');
  await User.updateOne({ _id: u._id }, { $set: { password_hash: await hashearClave(nueva), debe_cambiar_clave: false, sesiones: [] } });
  await Auditoria.registrar({ actor: actor(u), accion: 'super.clave.cambiada', recurso: 'usuario', recurso_id: u._id, ...ctx });
  return sesionCompleta(await User.findById(u._id), ctx);
}

export async function regenerarCodigos(usuarioId, ctx = {}) {
  const { codigos, hashes } = generarCodigosRecuperacion();
  const u = await User.findByIdAndUpdate(usuarioId, { $set: { codigos_recuperacion: hashes } }, { returnDocument: 'after' });
  await Auditoria.registrar({ actor: actor(u), accion: 'super.2fa.codigos_regenerados', recurso: 'usuario', recurso_id: u._id, ...ctx });
  return { codigos_recuperacion: codigos };
}
