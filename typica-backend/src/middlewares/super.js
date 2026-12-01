// Middlewares de seguridad del portal Super Admin.
import env from '../config/env.js';
import { User } from '../models/index.js';
import { noAutorizado, AppError } from '../utils/errores.js';
import * as SuperAuth from '../services/SuperAuthService.js';
import * as Auditoria from '../services/AuditoriaService.js';

/** Si el portal está deshabilitado, responde como si no existiera. */
export function portalHabilitado(_req, res, next) {
  if (!env.SUPER_PANEL_HABILITADO) return res.status(404).json({ error: { codigo: 'RUTA_NO_ENCONTRADA', mensaje: 'No existe' } });
  next();
}

/** Lista blanca de IPs (SUPER_IPS_PERMITIDAS). Fuera de la lista se responde 404 para no revelar el portal. */
export function ipPermitida(req, res, next) {
  if (!env.SUPER_IPS_LISTA.length) return next();
  const ip = (req.ip ?? '').replace(/^::ffff:/, '');
  if (env.SUPER_IPS_LISTA.includes(ip)) return next();
  Auditoria.registrar({ accion: 'super.ip_rechazada', resultado: 'fallo', ...Auditoria.contexto(req), detalles: { ruta: req.originalUrl } });
  return res.status(404).json({ error: { codigo: 'RUTA_NO_ENCONTRADA', mensaje: 'No existe' } });
}

/** El portal solo acepta peticiones de su propia página (mismo origen). */
export function mismoOrigen(req, res, next) {
  const origen = req.get('origin');
  if (!origen) return next();
  try {
    if (new URL(origen).host === req.get('host')) return next();
  } catch {
    // origen malformado
  }
  return res.status(403).json({ error: { codigo: 'ORIGEN_NO_PERMITIDO', mensaje: 'Origen no permitido' } });
}

/** Ninguna respuesta del portal se guarda en caché ni se indexa. */
export function sinCache(_req, res, next) {
  res.set({ 'Cache-Control': 'no-store, max-age=0', Pragma: 'no-cache', 'X-Robots-Tag': 'noindex, nofollow' });
  next();
}

/** Sesión de super admin: token del portal (clave y audiencia propias), rol superadmin y 2FA activo. */
export async function requiereSuperSesion(req, _res, next) {
  const [tipo, token] = (req.get('authorization') || '').split(' ');
  if (tipo !== 'Bearer' || !token) return next(noAutorizado('Debes iniciar sesión'));
  let datos;
  try {
    datos = SuperAuth.verificarAccess(token);
  } catch {
    return next(noAutorizado('La sesión venció o no es válida', 'TOKEN_INVALIDO'));
  }
  const u = await User.findById(datos.sub).lean();
  if (!u || !u.activo || u.rol !== 'superadmin' || !u.totp?.activo) return next(noAutorizado('Sesión no válida'));
  if (u.bloqueado_hasta && u.bloqueado_hasta > new Date()) return next(noAutorizado('La cuenta está bloqueada', 'ACCESO_BLOQUEADO'));
  req.usuario = { id: String(u._id), nombre: u.nombre, email: u.email, rol: u.rol, debe_cambiar_clave: u.debe_cambiar_clave };
  if (u.debe_cambiar_clave && !req.originalUrl.startsWith('/api/super/auth/')) {
    return next(new AppError(403, 'CAMBIO_CLAVE_REQUERIDO', 'Debes cambiar tu contraseña antes de continuar'));
  }
  next();
}

/** Acción crítica: exige el código actual de la app autenticadora en la cabecera X-Codigo-2FA. */
export async function requiereCodigo2FA(req, _res, next) {
  await SuperAuth.verificarPaso(req.usuario.id, req.get('x-codigo-2fa'), Auditoria.contexto(req));
  next();
}

/** Registra la acción en la auditoría al terminar la respuesta (con su resultado). */
export function auditar(accion, recurso) {
  return (req, res, next) => {
    res.on('finish', () => {
      Auditoria.registrar({
        actor: req.usuario,
        accion,
        recurso,
        recurso_id: req.params?.id ?? req.params?.numero ?? null,
        resultado: res.statusCode < 400 ? 'ok' : 'fallo',
        detalles: { status: res.statusCode, ...(res.locals.auditoria ?? {}) },
        ...Auditoria.contexto(req),
      });
    });
    next();
  };
}
