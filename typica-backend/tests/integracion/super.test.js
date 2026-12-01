// Portal Super Admin contra MongoDB real: acceso con 2FA, acciones críticas, configuración y auditoría.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { crearApp } from '../../src/app.js';
import { conectarBD } from '../../src/config/db.js';
import { User, AuditLog, Category, Product, BusinessHours } from '../../src/models/index.js';
import { hashearClave } from '../../src/services/AuthService.js';
import { invalidar } from '../../src/services/ConfiguracionService.js';
import { precioADecimal } from '../../src/utils/dinero.js';
import * as totp from '../../src/utils/totp.js';

let replset;
let app;
let reloj = new Date('2026-12-01T14:00:00Z').getTime(); // martes 10:00 en La Paz
const s = { secreto: null, token: null, cookie: null, codigos: null };

const avanzar = (segundos = 30) => vi.setSystemTime((reloj += segundos * 1000));
const codigoActual = () => totp.codigoParaPaso(s.secreto, totp.pasoActual(Date.now()));
const auth = () => ({ Authorization: `Bearer ${s.token}` });
/** Código 2FA nuevo: cada código sirve una sola vez, así que se avanza al siguiente paso de 30 s. */
const nuevoCodigo = () => {
  avanzar(30);
  return codigoActual();
};

beforeAll(async () => {
  replset = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' }, binary: { systemBinary: process.env.MONGOMS_SYSTEM_BINARY } });
  await conectarBD(replset.getUri('typica_super_test'));
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(reloj);
  app = crearApp();

  await User.create({ nombre: 'Dueño', email: 'dueno@typica.bo', rol: 'superadmin', password_hash: await hashearClave('Temporal-Inicial-1'), debe_cambiar_clave: true });
  await User.create({ nombre: 'Encargado', email: 'admin@typica.bo', rol: 'admin', password_hash: await hashearClave('clave-admin-123') });
  const cat = await Category.create({ nombre: 'Cafés', slug: 'cafes' });
  await Product.create({ nombre: 'Cappuccino', categoria_id: cat._id, precio: precioADecimal(18) });
  for (let d = 0; d < 7; d++) await BusinessHours.create({ dia_semana: d, apertura: '08:00', cierre: '20:00' });
});

afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
  await replset?.stop();
});

describe('Acceso con verificación en dos pasos', () => {
  it('el super admin NO puede entrar por el login del panel normal', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'dueno@typica.bo', clave: 'Temporal-Inicial-1' });
    expect(r.status).toBe(401);
  });

  it('primer acceso: pide activar 2FA con QR y entrega 10 códigos de recuperación', async () => {
    const r = await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'Temporal-Inicial-1' });
    expect(r.status).toBe(200);
    expect(r.body.paso).toBe('enrolar');
    expect(r.body.qr).toMatch(/^data:image\/png;base64,/);
    s.secreto = r.body.secreto;

    const malo = await request(app).post('/api/super/auth/2fa/activar').send({ token_temporal: r.body.token_temporal, codigo: '000000' });
    expect(malo.status).toBe(401);

    const ok = await request(app).post('/api/super/auth/2fa/activar').send({ token_temporal: r.body.token_temporal, codigo: codigoActual() });
    expect(ok.status).toBe(200);
    expect(ok.body.codigos_recuperacion).toHaveLength(10);
    expect(ok.body.usuario.debe_cambiar_clave).toBe(true);
    expect(ok.headers['set-cookie'][0]).toMatch(/typica_super_refresh=.*HttpOnly.*SameSite=Strict/i);
    s.token = ok.body.access_token;
    s.codigos = ok.body.codigos_recuperacion;

    const u = await User.findOne({ email: 'dueno@typica.bo' }).lean();
    expect(u.totp.secreto_cifrado).toMatch(/^v1:/);
    expect(u.totp.secreto_cifrado).not.toContain(s.secreto);
    expect(u.codigos_recuperacion[0]).toMatch(/^[a-f0-9]{64}$/);
  });

  it('con contraseña temporal solo puede cambiarla; el cambio exige código 2FA', async () => {
    expect((await request(app).get('/api/super/resumen').set(auth())).body.error.codigo).toBe('CAMBIO_CLAVE_REQUERIDO');
    const sinCodigo = await request(app).patch('/api/super/auth/clave').set(auth()).send({ actual: 'Temporal-Inicial-1', nueva: 'ClaveSegura2026' });
    expect(sinCodigo.status).toBe(403);
    expect(sinCodigo.body.error.codigo).toBe('CODIGO_2FA_REQUERIDO');
    const r = await request(app).patch('/api/super/auth/clave').set(auth()).set('X-Codigo-2FA', nuevoCodigo()).send({ actual: 'Temporal-Inicial-1', nueva: 'ClaveSegura2026' });
    expect(r.status).toBe(200);
    s.token = r.body.access_token;
    s.cookie = r.headers['set-cookie'][0].split(';')[0];
    expect((await request(app).get('/api/super/resumen').set(auth())).status).toBe(200);
  });

  it('login normal: contraseña y luego código; el mismo código no sirve dos veces', async () => {
    const r = await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'ClaveSegura2026' });
    expect(r.body.paso).toBe('2fa');
    const codigo = nuevoCodigo();
    const ok = await request(app).post('/api/super/auth/2fa').send({ token_temporal: r.body.token_temporal, codigo });
    expect(ok.status).toBe(200);
    const r2 = await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'ClaveSegura2026' });
    const repetido = await request(app).post('/api/super/auth/2fa').send({ token_temporal: r2.body.token_temporal, codigo });
    expect(repetido.body.error.codigo).toBe('CODIGO_YA_USADO');
  });

  it('un código de recuperación sirve una sola vez', async () => {
    const r = await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'ClaveSegura2026' });
    const ok = await request(app).post('/api/super/auth/2fa').send({ token_temporal: r.body.token_temporal, codigo_recuperacion: s.codigos[0] });
    expect(ok.status).toBe(200);
    expect(ok.body.usuario.codigos_recuperacion_restantes).toBe(9);
    s.token = ok.body.access_token;
    s.cookie = ok.headers['set-cookie'][0].split(';')[0];
  });

  it('3 fallos (contraseña o código) bloquean la cuenta 30 minutos y cierran sus sesiones', async () => {
    const r = await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'ClaveSegura2026' });
    const t = r.body.token_temporal;
    expect((await request(app).post('/api/super/auth/2fa').send({ token_temporal: t, codigo: '111111' })).body.error.detalles.intentos_restantes).toBe(2);
    expect((await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'mala' })).body.error.detalles.intentos_restantes).toBe(1);
    const tercero = await request(app).post('/api/super/auth/2fa').send({ token_temporal: t, codigo: '222222' });
    expect(tercero.status).toBe(429);
    expect((await request(app).get('/api/super/resumen').set(auth())).status).toBe(401);

    avanzar(31 * 60);
    const r2 = await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'ClaveSegura2026' });
    const ok = await request(app).post('/api/super/auth/2fa').send({ token_temporal: r2.body.token_temporal, codigo: nuevoCodigo() });
    expect(ok.status).toBe(200);
    s.token = ok.body.access_token;
    s.cookie = ok.headers['set-cookie'][0].split(';')[0];
  });

  it('refresh con rotación y duración máxima de la sesión (8 horas)', async () => {
    const r = await request(app).post('/api/super/auth/refresh').set('Cookie', s.cookie);
    expect(r.status).toBe(200);
    s.cookie = r.headers['set-cookie'][0].split(';')[0];
    s.token = r.body.access_token;
    avanzar(8 * 3600 + 60);
    const vencida = await request(app).post('/api/super/auth/refresh').set('Cookie', s.cookie);
    expect(vencida.status).toBe(401);
    const l = await request(app).post('/api/super/auth/login').send({ email: 'dueno@typica.bo', clave: 'ClaveSegura2026' });
    const ok = await request(app).post('/api/super/auth/2fa').send({ token_temporal: l.body.token_temporal, codigo: nuevoCodigo() });
    s.token = ok.body.access_token;
  });

  it('peticiones desde otro origen se rechazan', async () => {
    const r = await request(app).get('/api/super/resumen').set(auth()).set('Origin', 'https://sitio-malicioso.com');
    expect(r.status).toBe(403);
    expect(r.body.error.codigo).toBe('ORIGEN_NO_PERMITIDO');
  });

  it('las respuestas del portal no se guardan en caché', async () => {
    const r = await request(app).get('/api/super/sistema').set(auth());
    expect(r.headers['cache-control']).toContain('no-store');
    expect(r.body.base_de_datos.estado).toBe('conectada');
  });
});

describe('Administración de usuarios', () => {
  let idAdmin;
  let idNuevo;

  it('lista todos los usuarios; las cuentas superadmin no son editables', async () => {
    const r = await request(app).get('/api/super/usuarios').set(auth());
    const dueno = r.body.usuarios.find((u) => u.email === 'dueno@typica.bo');
    expect(dueno).toMatchObject({ rol: 'superadmin', editable: false, dos_pasos_activo: true });
    idAdmin = r.body.usuarios.find((u) => u.email === 'admin@typica.bo').id;
    const intento = await request(app).patch(`/api/super/usuarios/${dueno.id}`).set(auth()).set('X-Codigo-2FA', nuevoCodigo()).send({ activo: false });
    expect(intento.status).toBe(403);
    expect(intento.body.error.codigo).toBe('CUENTA_PROTEGIDA');
  });

  it('crear usuario exige código 2FA y devuelve una contraseña temporal una sola vez', async () => {
    expect((await request(app).post('/api/super/usuarios').set(auth()).send({ nombre: 'Barista', email: 'barista@typica.bo', rol: 'personal' })).status).toBe(403);
    const r = await request(app).post('/api/super/usuarios').set(auth()).set('X-Codigo-2FA', nuevoCodigo()).send({ nombre: 'Barista', email: 'barista@typica.bo', rol: 'personal' });
    expect(r.status).toBe(201);
    expect(r.body.clave_temporal).toHaveLength(12);
    idNuevo = r.body.usuario.id;
    const l = await request(app).post('/api/auth/login').send({ email: 'barista@typica.bo', clave: r.body.clave_temporal });
    expect(l.body.usuario.debe_cambiar_clave).toBe(true);
  });

  it('desbloquear, restablecer clave y cerrar sesiones', async () => {
    for (let i = 0; i < 3; i++) await request(app).post('/api/auth/login').send({ email: 'admin@typica.bo', clave: 'mala' });
    expect((await request(app).get('/api/super/usuarios').set(auth())).body.usuarios.find((u) => u.id === idAdmin).bloqueado).toBe(true);
    expect((await request(app).post(`/api/super/usuarios/${idAdmin}/desbloquear`).set(auth())).body.bloqueado).toBe(false);
    expect((await request(app).post('/api/auth/login').send({ email: 'admin@typica.bo', clave: 'clave-admin-123' })).status).toBe(200);

    const rc = await request(app).post(`/api/super/usuarios/${idNuevo}/restablecer-clave`).set(auth()).set('X-Codigo-2FA', nuevoCodigo());
    expect(rc.body.clave_temporal).toBeTruthy();
    expect((await request(app).post(`/api/super/usuarios/${idAdmin}/cerrar-sesiones`).set(auth())).body.sesiones_activas).toBe(0);
  });

  it('el administrador del panel no ve ni modifica cuentas superadmin', async () => {
    const l = await request(app).post('/api/auth/login').send({ email: 'admin@typica.bo', clave: 'clave-admin-123' });
    const lista = await request(app).get('/api/admin/usuarios').set('Authorization', `Bearer ${l.body.access_token}`);
    expect(lista.body.usuarios.some((u) => u.rol === 'superadmin')).toBe(false);
    const dueno = await User.findOne({ email: 'dueno@typica.bo' });
    const e = await request(app).patch(`/api/admin/usuarios/${dueno._id}`).set('Authorization', `Bearer ${l.body.access_token}`).send({ activo: false });
    expect(e.status).toBe(404);
  });

  it('el token del super admin también sirve en el panel (administra toda la página)', async () => {
    const r = await request(app).get('/api/admin/reportes/ventas').set(auth());
    expect(r.status).toBe(200);
  });
});

describe('Configuración del sitio', () => {
  it('pausar pedidos: el sitio lo informa y POST /api/pedidos responde 422 PEDIDOS_PAUSADOS', async () => {
    const r = await request(app).patch('/api/super/configuracion').set(auth()).set('X-Codigo-2FA', nuevoCodigo()).send({ pedidos_habilitados: false, mensaje_pedidos_pausados: 'Volvemos mañana' });
    expect(r.status).toBe(200);
    const inicio = await request(app).get('/api/inicio');
    expect(inicio.body.sitio).toMatchObject({ pedidos_habilitados: false, mensaje_pedidos_pausados: 'Volvemos mañana' });
    const prod = await Product.findOne().lean();
    vi.setSystemTime(new Date('2026-12-08T14:00:00Z')); // martes 10:00
    const p = await request(app).post('/api/pedidos').set('Idempotency-Key', 'pausado-12345').send({ items: [{ producto_id: String(prod._id), cantidad: 1 }], nombre: 'A', telefono: '71234567', hora_recojo: '10:30', consentimiento: true });
    vi.setSystemTime(reloj);
    expect(p.status).toBe(422);
    expect(p.body.error.codigo).toBe('PEDIDOS_PAUSADOS');
  });

  it('modo mantenimiento: el sitio público responde 503 y /api/inicio informa el mensaje', async () => {
    await request(app).patch('/api/super/configuracion').set(auth()).set('X-Codigo-2FA', nuevoCodigo()).send({ modo_mantenimiento: true, mensaje_mantenimiento: 'Volvemos pronto' });
    expect((await request(app).get('/api/menu')).status).toBe(503);
    expect((await request(app).get('/api/inicio')).body.sitio).toMatchObject({ mantenimiento: true, mensaje_mantenimiento: 'Volvemos pronto' });
    await request(app).patch('/api/super/configuracion').set(auth()).set('X-Codigo-2FA', nuevoCodigo()).send({ modo_mantenimiento: false, pedidos_habilitados: true });
    expect((await request(app).get('/api/menu')).status).toBe(200);
  });

  it('número de WhatsApp desde la configuración y funciones de IA', async () => {
    const r = await request(app)
      .patch('/api/super/configuracion')
      .set(auth())
      .set('X-Codigo-2FA', nuevoCodigo())
      .send({ whatsapp_phone: '591 7000-1122', funciones: { asistente: false } });
    expect(r.body).toMatchObject({ whatsapp_efectivo: '59170001122', funciones_efectivas: { asistente: false } });
    const a = await request(app).post('/api/admin/asistente').set(auth()).send({ mensaje: '¿Cuánto vendimos?' });
    expect(a.body.error.codigo).toBe('FUNCION_DESACTIVADA');
    invalidar();
  });
});

describe('Auditoría', () => {
  it('registra accesos, acciones del panel y del super admin', async () => {
    const mal = await request(app).patch('/api/super/configuracion').set(auth()).set('X-Codigo-2FA', '000000').send({ nombre_negocio: 'X' });
    expect(mal.status).toBe(403);
    expect(mal.body.error.codigo).toBe('CODIGO_2FA_INVALIDO');
    const r = await request(app).get('/api/super/auditoria').set(auth()).query({ limite: 200 });
    const acciones = r.body.entradas.map((e) => e.accion);
    for (const a of ['super.2fa.activado', 'super.login.ok', 'super.cuenta.bloqueada', 'panel.login.fallido', 'panel.cuenta.bloqueada', 'super.usuario.crear', 'super.config.actualizar', 'super.2fa.confirmacion_fallida']) {
      expect(acciones, a).toContain(a);
    }
    const intentoPanel = r.body.entradas.find((e) => e.detalles?.motivo === 'superadmin_en_panel');
    expect(intentoPanel).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toMatch(/ClaveSegura2026|Temporal-Inicial/);
  });

  it('la cadena está íntegra y detecta modificaciones o borrados', async () => {
    expect((await request(app).get('/api/super/auditoria/verificar').set(auth())).body.ok).toBe(true);
    const e = await AuditLog.findOne({ accion: 'super.usuario.crear' });
    await AuditLog.collection.updateOne({ _id: e._id }, { $set: { actor_email: 'otro@x.bo' } });
    const v = await request(app).get('/api/super/auditoria/verificar').set(auth());
    expect(v.body).toMatchObject({ ok: false, error: { seq: e.seq } });
    await AuditLog.collection.updateOne({ _id: e._id }, { $set: { actor_email: e.actor_email } });

    const otra = await AuditLog.findOne({ accion: 'super.config.actualizar' });
    await AuditLog.collection.deleteOne({ _id: otra._id });
    const v2 = await request(app).get('/api/super/auditoria/verificar').set(auth());
    expect(v2.body.ok).toBe(false);
    expect(v2.body.error.motivo).toMatch(/borrado/);
  });

  it('exporta la auditoría a CSV', async () => {
    const r = await request(app).get('/api/super/auditoria').set(auth()).query({ formato: 'csv', accion: 'super.' });
    expect(r.text.startsWith('﻿seq;fecha')).toBe(true);
  });
});

describe('Emergencia y página', () => {
  it('cerrar todas las sesiones mantiene solo la del super admin que lo pide', async () => {
    const r = await request(app).post('/api/super/seguridad/cerrar-sesiones').set(auth()).set('X-Codigo-2FA', nuevoCodigo());
    expect(r.status).toBe(200);
    const otros = await User.find({ email: { $ne: 'dueno@typica.bo' } }).lean();
    expect(otros.every((u) => u.sesiones.length === 0)).toBe(true);
  });

  it('la página /superadmin/ se sirve con CSP estricta y sin poder incrustarse', async () => {
    const r = await request(app).get('/superadmin/');
    expect(r.status).toBe(200);
    expect(r.text).toContain('Super Admin');
    expect(r.headers['content-security-policy']).toContain("default-src 'self'");
    expect(r.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(r.headers['x-robots-tag']).toContain('noindex');
    expect((await request(app).get('/superadmin/no-existe.js')).status).toBe(404);
  });
});
