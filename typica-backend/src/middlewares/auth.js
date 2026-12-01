// Autenticación con access token JWT (cabecera Authorization: Bearer) y autorización por rol (TRD 5).
// El panel acepta tokens del panel y, para el super admin, tokens del portal Super Admin (que exigen 2FA).
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/index.js';
import { noAutorizado, prohibido } from '../utils/errores.js';
import * as SuperAuth from '../services/SuperAuthService.js';
import * as Auditoria from '../services/AuditoriaService.js';

function leerToken(token) {
  try {
    const datos = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (datos.tipo === 'access' && !datos.aud) return { datos, origen: 'panel' };
  } catch {
    // se intenta como token del portal super admin
  }
  if (env.SUPER_PANEL_HABILITADO) {
    try {
      return { datos: SuperAuth.verificarAccess(token), origen: 'super' };
    } catch {
      // inválido
    }
  }
  return null;
}

export async function requiereSesion(req, _res, next) {
  const [tipo, token] = (req.get('authorization') || '').split(' ');
  if (tipo !== 'Bearer' || !token) return next(noAutorizado('Debes iniciar sesión'));

  const leido = leerToken(token);
  if (!leido) return next(noAutorizado('La sesión venció o no es válida', 'TOKEN_INVALIDO'));

  const usuario = await User.findById(leido.datos.sub).lean();
  if (!usuario || !usuario.activo) return next(noAutorizado('El usuario no existe o está desactivado'));
  // Un super admin solo entra con el token del portal (con 2FA); el panel normal no le sirve.
  if (usuario.rol === 'superadmin' && (leido.origen !== 'super' || !usuario.totp?.activo)) return next(noAutorizado('Sesión no válida'));
  if (usuario.rol !== 'superadmin' && leido.origen === 'super') return next(noAutorizado('Sesión no válida'));

  req.usuario = { id: String(usuario._id), nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, debe_cambiar_clave: usuario.debe_cambiar_clave };

  // Tras un restablecimiento, solo se permite cambiar la contraseña.
  if (usuario.debe_cambiar_clave && !req.originalUrl.startsWith('/api/auth/')) {
    return next(prohibido('Debes cambiar tu contraseña antes de continuar', 'CAMBIO_CLAVE_REQUERIDO'));
  }
  next();
}

/** El super admin puede usar cualquier ruta del panel. */
export function requiereRol(...roles) {
  return (req, _res, next) => {
    if (!req.usuario) return next(noAutorizado());
    if (req.usuario.rol !== 'superadmin' && !roles.includes(req.usuario.rol)) return next(prohibido());
    next();
  };
}

/** Auditoría de todas las acciones que modifican datos en el panel (POST, PATCH, PUT, DELETE). */
export function auditarPanel(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  res.on('finish', () => {
    const ruta = `${req.baseUrl}${req.route?.path ?? req.path}`.replace(/^\/api\/admin/, '');
    Auditoria.registrar({
      actor: req.usuario,
      accion: `panel.${req.method.toLowerCase()} ${ruta}`,
      recurso: ruta.split('/')[1] ?? null,
      recurso_id: req.params?.id ?? req.params?.numero ?? null,
      resultado: res.statusCode < 400 ? 'ok' : 'fallo',
      detalles: { status: res.statusCode, ...(req.body?.estado ? { estado: req.body.estado } : {}), ...(req.body?.disponible !== undefined ? { disponible: req.body.disponible } : {}) },
      ...Auditoria.contexto(req),
    });
  });
  next();
}
