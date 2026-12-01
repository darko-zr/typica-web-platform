// Controladores del portal Super Admin (/api/super).
import env from '../config/env.js';
import * as SuperAuth from '../services/SuperAuthService.js';
import * as SuperAdmin from '../services/SuperAdminService.js';
import * as Config from '../services/ConfiguracionService.js';
import * as Auditoria from '../services/AuditoriaService.js';
import { rangoUtc } from '../utils/tiempo.js';

const COOKIE = 'typica_super_refresh';

// La página del portal se sirve desde el mismo dominio que la API, así la cookie puede ser SameSite=Strict.
function opcionesCookie(expira) {
  return { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'strict', path: '/api/super/auth', expires: expira };
}

function responderConSesion(res, { usuario, access_token, refresh_token, refresh_expira, ...resto }) {
  res.cookie(COOKIE, refresh_token, opcionesCookie(refresh_expira));
  res.json({ usuario, access_token, sesion_expira: refresh_expira, ...resto });
}

// ---------------------------------------------------------------- acceso
export async function login(req, res) {
  const { email, clave } = req.datos.body;
  res.json(await SuperAuth.iniciarSesion(email, clave, Auditoria.contexto(req)));
}

export async function activarDosPasos(req, res) {
  const { token_temporal, codigo } = req.datos.body;
  responderConSesion(res, await SuperAuth.activarDosPasos(token_temporal, codigo, Auditoria.contexto(req)));
}

export async function verificarDosPasos(req, res) {
  const { token_temporal, ...codigos } = req.datos.body;
  responderConSesion(res, await SuperAuth.verificarDosPasos(token_temporal, codigos, Auditoria.contexto(req)));
}

export async function refresh(req, res) {
  try {
    responderConSesion(res, await SuperAuth.renovar(req.cookies?.[COOKIE]));
  } catch (err) {
    res.clearCookie(COOKIE, opcionesCookie());
    throw err;
  }
}

export async function logout(req, res) {
  await SuperAuth.cerrarSesion(req.cookies?.[COOKIE], Auditoria.contexto(req));
  res.clearCookie(COOKIE, opcionesCookie());
  res.status(204).end();
}

export async function yo(req, res) {
  res.json(await SuperAuth.obtenerPerfil(req.usuario.id));
}

export async function cambiarClave(req, res) {
  const { actual, nueva } = req.datos.body;
  responderConSesion(res, await SuperAuth.cambiarClave(req.usuario.id, actual, nueva, Auditoria.contexto(req)));
}

export async function regenerarCodigos(req, res) {
  res.json(await SuperAuth.regenerarCodigos(req.usuario.id, Auditoria.contexto(req)));
}

// ---------------------------------------------------------------- resumen y sistema
export async function resumen(_req, res) {
  const [sistema, seguridad] = await Promise.all([SuperAdmin.estadoSistema(), SuperAdmin.resumenSeguridad()]);
  res.json({ sistema, seguridad });
}

export async function sistema(_req, res) {
  res.json(await SuperAdmin.estadoSistema());
}

export async function seguridad(_req, res) {
  res.json(await SuperAdmin.resumenSeguridad());
}

export async function cerrarTodasLasSesiones(req, res) {
  const r = await SuperAdmin.cerrarTodasLasSesiones(req.usuario.id);
  res.locals.auditoria = r;
  res.json(r);
}

// ---------------------------------------------------------------- usuarios
export async function listarUsuarios(req, res) {
  res.json({ usuarios: await SuperAdmin.listarUsuarios(req.datos.query) });
}
export async function crearUsuario(req, res) {
  const r = await SuperAdmin.crearUsuario(req.datos.body);
  res.locals.auditoria = { email: r.usuario.email, rol: r.usuario.rol };
  res.status(201).json(r);
}
export async function editarUsuario(req, res) {
  res.locals.auditoria = { cambios: Object.keys(req.datos.body) };
  res.json(await SuperAdmin.editarUsuario(req.datos.params.id, req.datos.body));
}
export async function desbloquearUsuario(req, res) {
  res.json(await SuperAdmin.desbloquear(req.datos.params.id));
}
export async function restablecerClave(req, res) {
  res.json(await SuperAdmin.restablecerClave(req.datos.params.id));
}
export async function cerrarSesionesUsuario(req, res) {
  res.json(await SuperAdmin.cerrarSesionesDe(req.datos.params.id));
}

// ---------------------------------------------------------------- configuración
export async function obtenerConfiguracion(_req, res) {
  res.json(await Config.vista());
}
export async function actualizarConfiguracion(req, res) {
  res.locals.auditoria = { cambios: req.datos.body };
  res.json(await Config.actualizar(req.datos.body, req.usuario.id));
}

// ---------------------------------------------------------------- auditoría
export async function auditoria(req, res) {
  const { desde, hasta, formato, ...resto } = req.datos.query;
  const filtros = { ...resto };
  if (desde || hasta) {
    const r = rangoUtc(desde ?? hasta, hasta ?? desde);
    filtros.desde = desde ? r.inicio : undefined;
    filtros.hasta = hasta ? r.fin : undefined;
  }
  if (formato === 'csv') {
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    res.setHeader('content-disposition', 'attachment; filename="typica_auditoria.csv"');
    return res.send(await Auditoria.exportarCsv(filtros));
  }
  res.json(await Auditoria.listar(filtros));
}

export async function verificarAuditoria(_req, res) {
  res.json(await Auditoria.verificarCadena());
}
