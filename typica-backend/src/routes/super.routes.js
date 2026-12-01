// Rutas del portal Super Admin (/api/super). Capas de seguridad, en orden:
// portal habilitado → IP permitida → sin caché → límite de peticiones → sesión con 2FA → código 2FA en acciones críticas → auditoría.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import env from '../config/env.js';
import * as c from '../controllers/super.controller.js';
import { validar } from '../middlewares/validar.js';
import { portalHabilitado, ipPermitida, mismoOrigen, sinCache, requiereSuperSesion, requiereCodigo2FA, auditar } from '../middlewares/super.js';
import { super_ as e, params } from '../validators/esquemas.js';

const r = Router();

const limite = (ventanaMin, max) =>
  rateLimit({
    windowMs: ventanaMin * 60000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => res.status(429).json({ error: { codigo: 'DEMASIADAS_PETICIONES', mensaje: 'Demasiados intentos. Espera unos minutos.' } }),
  });

r.use(portalHabilitado, ipPermitida, mismoOrigen, sinCache);

// ---------------------------------------------------------------- acceso (sin sesión)
const limiteAcceso = limite(15, 10);
r.post('/auth/login', limiteAcceso, validar({ body: e.login }), c.login);
r.post('/auth/2fa/activar', limiteAcceso, validar({ body: e.activar }), c.activarDosPasos);
r.post('/auth/2fa', limiteAcceso, validar({ body: e.dosPasos }), c.verificarDosPasos);
r.post('/auth/refresh', limite(15, 60), c.refresh);
r.post('/auth/logout', c.logout);

// ---------------------------------------------------------------- con sesión
r.use(limite(1, 120), requiereSuperSesion);

r.get('/auth/yo', c.yo);
r.patch('/auth/clave', validar({ body: e.cambiarClave }), requiereCodigo2FA, c.cambiarClave);
r.post('/auth/2fa/codigos-recuperacion', requiereCodigo2FA, c.regenerarCodigos);

r.get('/resumen', c.resumen);
r.get('/sistema', c.sistema);
r.get('/seguridad', c.seguridad);
r.post('/seguridad/cerrar-sesiones', requiereCodigo2FA, auditar('super.sesiones.cerrar_todas'), c.cerrarTodasLasSesiones);

r.get('/usuarios', validar({ query: e.listarUsuarios }), c.listarUsuarios);
r.post('/usuarios', validar({ body: e.crearUsuario }), requiereCodigo2FA, auditar('super.usuario.crear', 'usuario'), c.crearUsuario);
r.patch('/usuarios/:id', validar({ params: params.id, body: e.editarUsuario }), requiereCodigo2FA, auditar('super.usuario.editar', 'usuario'), c.editarUsuario);
r.post('/usuarios/:id/desbloquear', validar({ params: params.id }), auditar('super.usuario.desbloquear', 'usuario'), c.desbloquearUsuario);
r.post('/usuarios/:id/restablecer-clave', validar({ params: params.id }), requiereCodigo2FA, auditar('super.usuario.restablecer_clave', 'usuario'), c.restablecerClave);
r.post('/usuarios/:id/cerrar-sesiones', validar({ params: params.id }), auditar('super.usuario.cerrar_sesiones', 'usuario'), c.cerrarSesionesUsuario);

r.get('/configuracion', c.obtenerConfiguracion);
r.patch('/configuracion', validar({ body: e.configuracion }), requiereCodigo2FA, auditar('super.config.actualizar', 'configuracion'), c.actualizarConfiguracion);

r.get('/auditoria', validar({ query: e.auditoria }), c.auditoria);
r.get('/auditoria/verificar', auditar('super.auditoria.verificar'), c.verificarAuditoria);

export default r;
