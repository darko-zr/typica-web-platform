// AuthService: inicio de sesión con bloqueo por intentos (RN-05), renovación con rotación y cierre de sesión.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/index.js';
import { AppError, noAutorizado } from '../utils/errores.js';
import * as Auditoria from './AuditoriaService.js';

const COSTO_BCRYPT = 12;
const MENSAJE_CREDENCIALES = 'Correo o contraseña incorrectos';
const MAX_SESIONES = 10;

// Hash ficticio para comparar en tiempo similar cuando el correo no existe.
const HASH_FICTICIO = bcrypt.hashSync('typica-hash-ficticio', 10);

function duracionMs(texto) {
  const m = /^(\d+)([smhd])$/.exec(texto);
  if (!m) return 15 * 60 * 1000;
  return Number(m[1]) * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[m[2]];
}

export const hashearClave = (clave) => bcrypt.hash(clave, COSTO_BCRYPT);

function emitirAccess(usuario) {
  return jwt.sign({ sub: String(usuario._id), rol: usuario.rol, tipo: 'access' }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_ACCESS_TTL,
  });
}

function emitirRefresh(usuario, jti) {
  return jwt.sign({ sub: String(usuario._id), jti, tipo: 'refresh' }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_REFRESH_TTL,
  });
}

const hashJti = (jti) => crypto.createHash('sha256').update(jti).digest('hex');

function perfil(usuario) {
  return { id: String(usuario._id), nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, debe_cambiar_clave: usuario.debe_cambiar_clave };
}

async function crearSesion(usuario) {
  const jti = crypto.randomUUID();
  const expira = new Date(Date.now() + duracionMs(env.JWT_REFRESH_TTL));
  const vigentes = (usuario.sesiones ?? []).filter((s) => s.expira > new Date()).slice(-(MAX_SESIONES - 1));
  await User.updateOne({ _id: usuario._id }, { $set: { sesiones: [...vigentes, { jti: hashJti(jti), expira }] } });
  return { access_token: emitirAccess(usuario), refresh_token: emitirRefresh(usuario, jti), refresh_expira: expira };
}

const actorDe = (u) => ({ id: String(u._id), email: u.email, rol: u.rol });

export async function iniciarSesion(email, clave, ctx = {}, ahora = new Date()) {
  const usuario = await User.findOne({ email: String(email).toLowerCase().trim() });

  // Las cuentas superadmin no pueden entrar por el panel normal: deben usar el portal con 2FA.
  if (!usuario || !usuario.activo || usuario.rol === 'superadmin') {
    await bcrypt.compare(clave, HASH_FICTICIO);
    await Auditoria.registrar({
      actor: usuario ? actorDe(usuario) : null,
      accion: 'panel.login.fallido',
      resultado: 'fallo',
      detalles: { email_intentado: String(email).slice(0, 120), motivo: usuario?.rol === 'superadmin' ? 'superadmin_en_panel' : 'usuario_invalido' },
      ...ctx,
    });
    throw noAutorizado(MENSAJE_CREDENCIALES, 'CREDENCIALES_INVALIDAS');
  }

  if (usuario.bloqueado_hasta && usuario.bloqueado_hasta > ahora) {
    const minutos = Math.ceil((usuario.bloqueado_hasta - ahora) / 60000);
    throw new AppError(429, 'ACCESO_BLOQUEADO', `Acceso bloqueado por intentos fallidos. Intenta de nuevo en ${minutos} minuto(s).`, {
      bloqueado_hasta: usuario.bloqueado_hasta,
      minutos_restantes: minutos,
    });
  }

  const correcta = await bcrypt.compare(clave, usuario.password_hash);
  if (!correcta) {
    // Si había un bloqueo vencido, el conteo empieza de nuevo.
    const previos = usuario.bloqueado_hasta && usuario.bloqueado_hasta <= ahora ? 0 : usuario.intentos_fallidos;
    const intentos = previos + 1;
    if (intentos >= env.LOGIN_MAX_INTENTOS) {
      const bloqueado_hasta = new Date(ahora.getTime() + env.LOGIN_BLOQUEO_MIN * 60000);
      await User.updateOne({ _id: usuario._id }, { $set: { intentos_fallidos: 0, bloqueado_hasta } });
      await Auditoria.registrar({ actor: actorDe(usuario), accion: 'panel.cuenta.bloqueada', resultado: 'fallo', recurso: 'usuario', recurso_id: usuario._id, ...ctx });
      throw new AppError(429, 'ACCESO_BLOQUEADO', `Superaste los ${env.LOGIN_MAX_INTENTOS} intentos. El acceso queda bloqueado ${env.LOGIN_BLOQUEO_MIN} minutos.`, {
        bloqueado_hasta,
        minutos_restantes: env.LOGIN_BLOQUEO_MIN,
      });
    }
    await User.updateOne({ _id: usuario._id }, { $set: { intentos_fallidos: intentos, bloqueado_hasta: null } });
    await Auditoria.registrar({ actor: actorDe(usuario), accion: 'panel.login.fallido', resultado: 'fallo', recurso: 'usuario', recurso_id: usuario._id, ...ctx });
    throw noAutorizado(MENSAJE_CREDENCIALES, 'CREDENCIALES_INVALIDAS', { intentos_restantes: env.LOGIN_MAX_INTENTOS - intentos });
  }

  await User.updateOne({ _id: usuario._id }, { $set: { intentos_fallidos: 0, bloqueado_hasta: null, ultimo_acceso: ahora, ultimo_ip: ctx.ip ?? null } });
  const tokens = await crearSesion(usuario);
  await Auditoria.registrar({ actor: actorDe(usuario), accion: 'panel.login.ok', recurso: 'usuario', recurso_id: usuario._id, ...ctx });
  return { usuario: perfil(usuario), ...tokens };
}

export async function renovar(refreshToken) {
  if (!refreshToken) throw noAutorizado('No hay sesión para renovar', 'SIN_REFRESH');
  let datos;
  try {
    datos = jwt.verify(refreshToken, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw noAutorizado('La sesión venció. Inicia sesión de nuevo.', 'REFRESH_INVALIDO');
  }
  if (datos.tipo !== 'refresh') throw noAutorizado('Token inválido', 'REFRESH_INVALIDO');

  const usuario = await User.findById(datos.sub);
  if (!usuario || !usuario.activo || usuario.rol === 'superadmin') throw noAutorizado('El usuario no existe o está desactivado');

  const h = hashJti(datos.jti);
  const actual = usuario.sesiones.find((s) => s.jti === h);
  if (!actual) {
    // Reutilización de un refresh ya rotado: se cierran todas las sesiones por seguridad.
    await User.updateOne({ _id: usuario._id }, { $set: { sesiones: [] } });
    throw noAutorizado('La sesión ya fue usada. Inicia sesión de nuevo.', 'REFRESH_REUTILIZADO');
  }
  usuario.sesiones = usuario.sesiones.filter((s) => s.jti !== h);
  const tokens = await crearSesion(usuario);
  return { usuario: perfil(usuario), ...tokens };
}

export async function cerrarSesion(refreshToken) {
  if (!refreshToken) return;
  try {
    const datos = jwt.verify(refreshToken, env.JWT_SECRET, { algorithms: ['HS256'], ignoreExpiration: true });
    await User.updateOne({ _id: datos.sub }, { $pull: { sesiones: { jti: hashJti(datos.jti) } } });
  } catch {
    // Token ilegible: no hay nada que invalidar.
  }
}

export async function cambiarClave(usuarioId, actual, nueva) {
  const usuario = await User.findById(usuarioId);
  if (!usuario) throw noAutorizado();
  const correcta = await bcrypt.compare(actual, usuario.password_hash);
  if (!correcta) throw new AppError(400, 'CLAVE_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta');
  usuario.password_hash = await hashearClave(nueva);
  usuario.debe_cambiar_clave = false;
  usuario.sesiones = [];
  await usuario.save();
  return crearSesion(usuario).then((t) => ({ usuario: perfil(usuario), ...t }));
}

export async function obtenerPerfil(usuarioId) {
  const usuario = await User.findById(usuarioId);
  if (!usuario) throw noAutorizado();
  return perfil(usuario);
}

export const opcionesCookieRefresh = (expira) => ({
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.COOKIE_SAMESITE || (env.NODE_ENV === 'production' ? 'none' : 'lax'),
  path: '/api/auth',
  expires: expira,
});
