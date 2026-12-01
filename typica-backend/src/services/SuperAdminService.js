// SuperAdminService: administración global de Typica desde el portal Super Admin.
// Usuarios del panel, seguridad, estado del sistema y cierre de sesiones de emergencia.
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { User, Product, Order, AuditLog, Category } from '../models/index.js';
import { ROLES_ASIGNABLES } from '../config/constantes.js';
import { conflicto, noEncontrado, prohibido } from '../utils/errores.js';
import { rangoUtc, hoyLocal } from '../utils/tiempo.js';
import { estadoBD } from '../config/db.js';
import { hashearClave } from './AuthService.js';
import * as ai from './aiClient.js';
import * as Config from './ConfiguracionService.js';

const claveTemporal = () => crypto.randomBytes(9).toString('base64url');

function resumenUsuario(u, ahora = new Date()) {
  return {
    id: String(u._id),
    nombre: u.nombre,
    email: u.email,
    rol: u.rol,
    activo: u.activo,
    bloqueado: Boolean(u.bloqueado_hasta && u.bloqueado_hasta > ahora),
    bloqueado_hasta: u.bloqueado_hasta && u.bloqueado_hasta > ahora ? u.bloqueado_hasta : null,
    debe_cambiar_clave: u.debe_cambiar_clave,
    dos_pasos_activo: Boolean(u.totp?.activo),
    sesiones_activas: (u.sesiones ?? []).filter((s) => s.expira > ahora).length,
    ultimo_acceso: u.ultimo_acceso,
    createdAt: u.createdAt,
    editable: u.rol !== 'superadmin',
  };
}

/** Las cuentas superadmin solo se administran por consola. */
async function cuentaEditable(id) {
  const u = await User.findById(id);
  if (!u) throw noEncontrado('El usuario no existe');
  if (u.rol === 'superadmin') throw prohibido('Las cuentas de super admin solo se administran desde la consola del servidor', 'CUENTA_PROTEGIDA');
  return u;
}

export async function listarUsuarios({ rol, q } = {}) {
  const filtro = {};
  if (rol) filtro.rol = rol;
  if (q) filtro.$or = [{ nombre: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { email: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
  const usuarios = await User.find(filtro).sort({ rol: 1, nombre: 1 }).lean();
  return usuarios.map((u) => resumenUsuario(u));
}

export async function crearUsuario({ nombre, email, rol }) {
  if (!ROLES_ASIGNABLES.includes(rol)) throw prohibido('Rol no permitido');
  const correo = email.toLowerCase();
  if (await User.exists({ email: correo })) throw conflicto('EMAIL_EN_USO', 'Ya existe un usuario con ese correo');
  const clave = claveTemporal();
  const u = await User.create({ nombre, email: correo, rol, password_hash: await hashearClave(clave), debe_cambiar_clave: true });
  return { usuario: resumenUsuario(u.toObject()), clave_temporal: clave };
}

export async function editarUsuario(id, datos) {
  await cuentaEditable(id);
  if (datos.rol && !ROLES_ASIGNABLES.includes(datos.rol)) throw prohibido('Rol no permitido');
  const cambios = { ...datos };
  if (datos.activo === false) cambios.sesiones = [];
  const u = await User.findByIdAndUpdate(id, { $set: cambios }, { returnDocument: 'after', runValidators: true }).lean();
  return resumenUsuario(u);
}

export async function desbloquear(id) {
  await cuentaEditable(id);
  const u = await User.findByIdAndUpdate(id, { $set: { intentos_fallidos: 0, bloqueado_hasta: null } }, { returnDocument: 'after' }).lean();
  return resumenUsuario(u);
}

export async function restablecerClave(id) {
  await cuentaEditable(id);
  const clave = claveTemporal();
  const u = await User.findByIdAndUpdate(
    id,
    { $set: { password_hash: await hashearClave(clave), debe_cambiar_clave: true, intentos_fallidos: 0, bloqueado_hasta: null, sesiones: [] } },
    { returnDocument: 'after' }
  ).lean();
  return { usuario: resumenUsuario(u), clave_temporal: clave };
}

export async function cerrarSesionesDe(id) {
  await cuentaEditable(id);
  const u = await User.findByIdAndUpdate(id, { $set: { sesiones: [] } }, { returnDocument: 'after' }).lean();
  return resumenUsuario(u);
}

/**
 * Botón de emergencia: cierra las sesiones de todos los usuarios (excepto la del super admin que lo pide).
 * Los access tokens ya emitidos siguen válidos hasta su vencimiento (15 min panel, 10 min super).
 */
export async function cerrarTodasLasSesiones(actorId) {
  const r = await User.updateMany({ _id: { $ne: actorId } }, { $set: { sesiones: [] } });
  return { usuarios_afectados: r.modifiedCount };
}

export async function resumenSeguridad(ahora = new Date()) {
  const hace24h = new Date(ahora.getTime() - 24 * 3600000);
  const [fallidos, bloqueados, usuarios, recientes, criticas] = await Promise.all([
    AuditLog.aggregate([
      { $match: { fecha: { $gte: hace24h }, resultado: 'fallo', accion: { $in: ['panel.login.fallido', 'super.login.fallido', 'super.2fa.fallido', 'super.2fa.confirmacion_fallida'] } } },
      { $group: { _id: '$accion', n: { $sum: 1 } } },
    ]),
    User.find({ bloqueado_hasta: { $gt: ahora } }).select('nombre email rol bloqueado_hasta').lean(),
    User.find({}).select('rol sesiones totp.activo activo').lean(),
    AuditLog.find({ accion: 'super.login.ok' }).sort({ seq: -1 }).limit(10).select('fecha actor_email ip detalles').lean(),
    AuditLog.find({ accion: { $regex: '^super\\.(usuario|config|sesiones|seguridad)' } }).sort({ seq: -1 }).limit(10).select('fecha actor_email accion recurso_id resultado').lean(),
  ]);
  const sesiones = usuarios.reduce((n, u) => n + (u.sesiones ?? []).filter((s) => s.expira > ahora).length, 0);
  return {
    ultimas_24h: Object.fromEntries(fallidos.map((f) => [f._id, f.n])),
    cuentas_bloqueadas: bloqueados.map((u) => ({ id: String(u._id), nombre: u.nombre, email: u.email, rol: u.rol, hasta: u.bloqueado_hasta })),
    sesiones_activas: sesiones,
    usuarios: {
      total: usuarios.length,
      activos: usuarios.filter((u) => u.activo).length,
      superadmins: usuarios.filter((u) => u.rol === 'superadmin').length,
      superadmins_sin_2fa: usuarios.filter((u) => u.rol === 'superadmin' && !u.totp?.activo).length,
    },
    accesos_super_recientes: recientes.map((r) => ({ fecha: r.fecha, email: r.actor_email, ip: r.ip, metodo: r.detalles?.metodo })),
    acciones_criticas_recientes: criticas.map((c) => ({ fecha: c.fecha, email: c.actor_email, accion: c.accion, recurso_id: c.recurso_id, resultado: c.resultado })),
  };
}

export async function estadoSistema() {
  const hoy = hoyLocal();
  const r = rangoUtc(hoy, hoy);
  let ping = null;
  try {
    const t = Date.now();
    await mongoose.connection.db.admin().ping();
    ping = Date.now() - t;
  } catch {
    ping = null;
  }
  let ia = { disponible: false };
  try {
    ia = { disponible: true, respuesta: await ai.salud() };
  } catch {
    ia = { disponible: false };
  }
  const [productos, agotados, categorias, pedidosHoy, enCurso, auditoria, config] = await Promise.all([
    Product.countDocuments({ activo: true }),
    Product.countDocuments({ activo: true, disponible: false }),
    Category.countDocuments({ activa: true }),
    Order.countDocuments({ createdAt: { $gte: r.inicio, $lt: r.fin } }),
    Order.countDocuments({ estado: { $in: ['pendiente', 'confirmado', 'listo'] } }),
    AuditLog.estimatedDocumentCount(),
    Config.vista(),
  ]);
  return {
    version: process.env.npm_package_version ?? '2.0.0',
    entorno: env.NODE_ENV,
    node: process.version,
    activo_desde: new Date(Date.now() - process.uptime() * 1000),
    base_de_datos: { estado: estadoBD(), ping_ms: ping, nombre: mongoose.connection.name },
    servicio_ia: { url_configurada: Boolean(env.AI_SERVICE_URL), ...ia },
    integraciones: { cloudinary: env.CLOUDINARY_CONFIGURADO, ga4: env.GA4_CONFIGURADO, whatsapp: config.whatsapp_efectivo },
    funciones: config.funciones_efectivas,
    sitio: { pedidos_habilitados: config.pedidos_habilitados, modo_mantenimiento: config.modo_mantenimiento },
    conteos: { productos_activos: productos, productos_agotados: agotados, categorias_activas: categorias, pedidos_hoy: pedidosHoy, pedidos_en_curso: enCurso, registros_auditoria: auditoria },
  };
}
