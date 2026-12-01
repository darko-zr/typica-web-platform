// Controladores de autenticación del panel. El refresh token viaja en cookie httpOnly (TRD 5).
import * as AuthService from '../services/AuthService.js';
import { contexto } from '../services/AuditoriaService.js';

const COOKIE = 'typica_refresh';

function responderConSesion(res, { usuario, access_token, refresh_token, refresh_expira }) {
  res.cookie(COOKIE, refresh_token, AuthService.opcionesCookieRefresh(refresh_expira));
  res.json({ usuario, access_token });
}

export async function login(req, res) {
  const { email, clave } = req.datos.body;
  responderConSesion(res, await AuthService.iniciarSesion(email, clave, contexto(req)));
}

export async function refresh(req, res) {
  try {
    responderConSesion(res, await AuthService.renovar(req.cookies?.[COOKIE]));
  } catch (err) {
    res.clearCookie(COOKIE, AuthService.opcionesCookieRefresh());
    throw err;
  }
}

export async function logout(req, res) {
  await AuthService.cerrarSesion(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, AuthService.opcionesCookieRefresh());
  res.status(204).end();
}

export async function yo(req, res) {
  res.json(await AuthService.obtenerPerfil(req.usuario.id));
}

export async function cambiarClave(req, res) {
  const { actual, nueva } = req.datos.body;
  responderConSesion(res, await AuthService.cambiarClave(req.usuario.id, actual, nueva));
}
