// Pruebas de integración contra MongoDB real (réplica de un nodo, para transacciones)
// y un servicio de IA simulado que cumple el contrato de docs/CONTRATO_SERVICIO_IA.md.
// Incluye los casos CP-01 a CP-05 del PRD.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { crearApp } from '../../src/app.js';
import { conectarBD } from '../../src/config/db.js';
import * as models from '../../src/models/index.js';
import { hashearClave } from '../../src/services/AuthService.js';
import { precioADecimal } from '../../src/utils/dinero.js';
import * as PrediccionService from '../../src/services/PrediccionService.js';

const { Category, Product, BusinessHours, User, Order, Customer, AvailabilityLog, Forecast } = models;

let replset;
let app;
let ia; // servidor de IA simulado
let iaActiva = false;
const ids = {};
const tokens = {};

// Martes 1 de diciembre de 2026, 10:00 en La Paz (14:00 UTC).
const MARTES_10 = new Date('2026-12-01T14:00:00Z');
const enLaPaz = (iso) => new Date(iso);

function pedido(items, extra = {}) {
  return { items, nombre: 'Cliente Prueba', telefono: '71234567', hora_recojo: '10:30', consentimiento: true, ...extra };
}

async function login(email, clave) {
  return request(app).post('/api/auth/login').send({ email, clave });
}

beforeAll(async () => {
  replset = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    binary: { systemBinary: process.env.MONGOMS_SYSTEM_BINARY },
  });
  await conectarBD(replset.getUri('typica_test'));
  // A partir de aquí la fecha del sistema queda fija (solo Date; los temporizadores siguen reales).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MARTES_10);
  app = crearApp();

  const cafes = await Category.create({ nombre: 'Cafés calientes', slug: 'cafes-calientes', orden: 0 });
  const postres = await Category.create({ nombre: 'Postres', slug: 'postres', orden: 1 });
  const vacia = await Category.create({ nombre: 'Vacía', slug: 'vacia', orden: 2 });
  ids.cafes = String(cafes._id);
  ids.postres = String(postres._id);
  ids.vacia = String(vacia._id);
  const cap = await Product.create({ nombre: 'Cappuccino', descripcion: 'Espresso y leche', categoria_id: cafes._id, precio: precioADecimal(18) });
  const bro = await Product.create({ nombre: 'Brownie', descripcion: 'Chocolate', categoria_id: postres._id, precio: precioADecimal(15) });
  ids.cap = String(cap._id);
  ids.bro = String(bro._id);

  for (let d = 0; d < 7; d++) {
    await BusinessHours.create({ dia_semana: d, apertura: d === 0 ? null : '08:00', cierre: d === 0 ? null : '20:00' });
  }
  await User.create({ nombre: 'Encargado', email: 'admin@typica.bo', rol: 'admin', password_hash: await hashearClave('clave-admin-123') });
  await User.create({ nombre: 'Barista', email: 'barista@typica.bo', rol: 'personal', password_hash: await hashearClave('clave-barista-123') });

  // Servicio de IA simulado.
  ia = http.createServer((req, res) => {
    let cuerpo = '';
    req.on('data', (c) => (cuerpo += c));
    req.on('end', () => {
      if (!iaActiva) {
        res.writeHead(503).end();
        return;
      }
      const datos = cuerpo ? JSON.parse(cuerpo) : {};
      const responder = (obj) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(obj));
      if (req.url === '/health') return responder({ estado: 'ok' });
      if (req.url === '/assistant/plan') {
        if (/cliente/i.test(datos.mensaje)) return responder({ consulta: null, parametros: {} });
        return responder({ consulta: 'ventas_periodo', parametros: { desde: datos.contexto.hoy, hasta: datos.contexto.hoy } });
      }
      if (req.url === '/assistant/answer') return responder({ texto: `Hoy se vendieron Bs ${datos.resultado.totales.total.monto}.` });
      if (req.url === '/forecast') {
        return responder({
          origen: 'modelo',
          semanas_usadas: 10,
          mae_modelo: 1.2,
          mae_referencia: 2.5,
          predicciones: datos.futuras.map((f) => ({ tipo: f.tipo, clave: f.clave, fecha: f.fecha, franja: f.franja, esperado: 4, minimo: 2, maximo: 6 })),
        });
      }
      if (req.url === '/recommendations') return responder({ recomendaciones: [{ producto_id: ids.cap, sugeridos: [{ producto_id: ids.bro, lift: 2.1, soporte: 6 }] }] });
      res.writeHead(404).end();
    });
  });
  await new Promise((r) => ia.listen(59999, '127.0.0.1', r));
});

afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
  await replset?.stop();
  await new Promise((r) => ia?.close(r));
});

describe('Rutas públicas', () => {
  it('GET /health con base conectada', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body.bd).toBe('conectada');
  });

  it('GET /api/menu: categorías activas con productos y precio numérico (RF-01)', async () => {
    const r = await request(app).get('/api/menu');
    expect(r.status).toBe(200);
    expect(r.body.categorias.map((c) => c.nombre)).toEqual(['Cafés calientes', 'Postres']);
    expect(r.body.categorias[0].productos[0]).toMatchObject({ nombre: 'Cappuccino', precio: 18, disponible: true });
  });

  it('GET /api/productos?q= busca sin tildes (RF-03)', async () => {
    const r = await request(app).get('/api/productos').query({ q: 'CAPPU' });
    expect(r.body.productos).toHaveLength(1);
    const vacio = await request(app).get('/api/productos').query({ q: 'pizza' });
    expect(vacio.body.productos).toEqual([]);
  });

  it('GET /api/inicio: local abierto el martes a las 10:00 (RF-11)', async () => {
    const r = await request(app).get('/api/inicio');
    expect(r.status).toBe(200);
    expect(r.body.estado).toMatchObject({ abierto: true, ventana_recojo: { desde: '10:20', hasta: '19:30' } });
  });

  it('POST /api/carrito/verificar devuelve precios de la base y total', async () => {
    const r = await request(app).post('/api/carrito/verificar').send({ items: [{ producto_id: ids.cap, cantidad: 2 }, { producto_id: ids.bro, cantidad: 1 }] });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ total: 51, todos_disponibles: true, horario: { abierto: true } });
  });

  it('POST /api/eventos acepta eventos conocidos y rechaza purchase desde el navegador', async () => {
    expect((await request(app).post('/api/eventos').send({ tipo: 'view_item', producto_id: ids.cap })).status).toBe(204);
    expect((await request(app).post('/api/eventos').send({ tipo: 'purchase' })).status).toBe(422);
  });
});

describe('Pedidos (CP-01, CP-04, CP-05)', () => {
  let numeroCp01;

  it('CP-01: crea el pedido con número TYP-0001, total del servidor y enlace de WhatsApp', async () => {
    const r = await request(app)
      .post('/api/pedidos')
      .set('Idempotency-Key', 'cp01-clave-unica')
      .send(pedido([{ producto_id: ids.cap, cantidad: 2 }, { producto_id: ids.bro, cantidad: 1 }]));
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ numero: 'TYP-0001', estado: 'pendiente', total: 51 });
    expect(r.body.mensaje_whatsapp).toBe('Hola Typica, soy Cliente Prueba. Pedido TYP-0001: 2 x Cappuccino (Bs 36,00), 1 x Brownie (Bs 15,00). Total: Bs 51,00. Recojo a las 10:30.');
    expect(r.body.enlace_whatsapp).toMatch(/^https:\/\/wa\.me\/59171234567\?text=Hola%20Typica/);
    expect(r.body).not.toHaveProperty('telefono');
    numeroCp01 = r.body.numero;

    const c = await Customer.findOne({ telefono: '59171234567' }).lean();
    expect(c.consentimiento.aceptado).toBe(true);
  });

  it('CP-05: misma Idempotency-Key devuelve 200 con el mismo pedido y el precio alterado se ignora', async () => {
    const r = await request(app)
      .post('/api/pedidos')
      .set('Idempotency-Key', 'cp01-clave-unica')
      .send(pedido([{ producto_id: ids.cap, cantidad: 2, precio: 1 }, { producto_id: ids.bro, cantidad: 1 }], { total: 1 }));
    expect(r.status).toBe(200);
    expect(r.body.numero).toBe(numeroCp01);
    expect(r.body.total).toBe(51);

    const nueva = await request(app).post('/api/pedidos').set('Idempotency-Key', 'precio-alterado-1').send(pedido([{ producto_id: ids.cap, cantidad: 1, precio: 0.01 }]));
    expect(nueva.status).toBe(201);
    expect(nueva.body.total).toBe(18);
  });

  it('CP-05: dos toques simultáneos con la misma clave crean un solo pedido', async () => {
    const enviar = () => request(app).post('/api/pedidos').set('Idempotency-Key', 'doble-toque-123').send(pedido([{ producto_id: ids.cap, cantidad: 1 }]));
    const [a, b] = await Promise.all([enviar(), enviar()]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.body.numero).toBe(b.body.numero);
    expect(await Order.countDocuments({ idempotency_key: 'doble-toque-123' })).toBe(1);
  });

  it('pedidos simultáneos reciben números distintos (contador atómico)', async () => {
    const rs = await Promise.all(
      Array.from({ length: 5 }, (_, i) => request(app).post('/api/pedidos').set('Idempotency-Key', `paralelo-${i}-xxxx`).send(pedido([{ producto_id: ids.bro, cantidad: 1 }])))
    );
    expect(rs.every((r) => r.status === 201)).toBe(true);
    expect(new Set(rs.map((r) => r.body.numero)).size).toBe(5);
  });

  it('sin Idempotency-Key o sin consentimiento responde 422', async () => {
    expect((await request(app).post('/api/pedidos').send(pedido([{ producto_id: ids.cap, cantidad: 1 }]))).body.error.codigo).toBe('IDEMPOTENCY_KEY_REQUERIDA');
    const r = await request(app).post('/api/pedidos').set('Idempotency-Key', 'sin-consent-1').send(pedido([{ producto_id: ids.cap, cantidad: 1 }], { consentimiento: false }));
    expect(r.status).toBe(422);
    expect(r.body.error.codigo).toBe('VALIDACION');
  });

  it('hora de recojo fuera de la ventana (19:45) responde 422 (RN-01)', async () => {
    const r = await request(app).post('/api/pedidos').set('Idempotency-Key', 'hora-mala-1').send(pedido([{ producto_id: ids.cap, cantidad: 1 }], { hora_recojo: '19:45' }));
    expect(r.status).toBe(422);
    expect(r.body.error).toMatchObject({ codigo: 'HORA_RECOJO_INVALIDA', detalles: { ventana: { desde: '10:20', hasta: '19:30' } } });
  });

  it('con el local cerrado (21:00) responde 422 LOCAL_CERRADO', async () => {
    vi.setSystemTime(enLaPaz('2026-12-02T01:00:00Z')); // martes 21:00 en La Paz
    const r = await request(app).post('/api/pedidos').set('Idempotency-Key', 'cerrado-1234').send(pedido([{ producto_id: ids.cap, cantidad: 1 }], { hora_recojo: '21:30' }));
    vi.setSystemTime(MARTES_10);
    expect(r.status).toBe(422);
    expect(r.body.error.codigo).toBe('LOCAL_CERRADO');
  });

  it('cantidad mayor a 10 sumando el mismo producto responde 422 (RN-03)', async () => {
    const r = await request(app)
      .post('/api/pedidos')
      .set('Idempotency-Key', 'cantidad-1234')
      .send(pedido([{ producto_id: ids.cap, cantidad: 6 }, { producto_id: ids.cap, cantidad: 5 }]));
    expect(r.status).toBe(422);
    expect(r.body.error.codigo).toBe('CANTIDAD_EXCEDIDA');
  });

  it('CP-04: el personal marca Brownie agotado y el pedido responde 409 sin crear nada', async () => {
    const b = await login('barista@typica.bo', 'clave-barista-123');
    tokens.personal = b.body.access_token;
    const antes = await Order.countDocuments();

    const d = await request(app).patch(`/api/admin/productos/${ids.bro}/disponibilidad`).set('Authorization', `Bearer ${tokens.personal}`).send({ disponible: false });
    expect(d.status).toBe(200);
    expect(await AvailabilityLog.countDocuments({ producto_id: ids.bro, agotado_hasta: null })).toBe(1);

    const r = await request(app)
      .post('/api/pedidos')
      .set('Idempotency-Key', 'cp04-agotado-1')
      .send(pedido([{ producto_id: ids.cap, cantidad: 1 }, { producto_id: ids.bro, cantidad: 1 }]));
    expect(r.status).toBe(409);
    expect(r.body.error.codigo).toBe('PRODUCTO_NO_DISPONIBLE');
    expect(r.body.error.detalles.productos).toEqual([{ producto_id: ids.bro, nombre: 'Brownie', motivo: 'agotado' }]);
    expect(await Order.countDocuments()).toBe(antes);

    const v = await request(app).post('/api/carrito/verificar').send({ items: [{ producto_id: ids.cap, cantidad: 1 }, { producto_id: ids.bro, cantidad: 1 }] });
    expect(v.body).toMatchObject({ total: 18, todos_disponibles: false });

    await request(app).patch(`/api/admin/productos/${ids.bro}/disponibilidad`).set('Authorization', `Bearer ${tokens.personal}`).send({ disponible: true });
    expect(await AvailabilityLog.countDocuments({ producto_id: ids.bro, agotado_hasta: null })).toBe(0);
  });
});

describe('Autenticación (CP-03)', () => {
  it('CP-03: 2 intentos fallidos dan 401, el tercero bloquea con 429 y la clave correcta también se rechaza', async () => {
    const r1 = await login('admin@typica.bo', 'cafe123');
    expect(r1.status).toBe(401);
    expect(r1.body.error.detalles.intentos_restantes).toBe(2);
    const r2 = await login('admin@typica.bo', 'cafe123');
    expect(r2.body.error.detalles.intentos_restantes).toBe(1);
    const r3 = await login('admin@typica.bo', 'cafe123');
    expect(r3.status).toBe(429);
    expect(r3.body.error.codigo).toBe('ACCESO_BLOQUEADO');
    const r4 = await login('admin@typica.bo', 'clave-admin-123');
    expect(r4.status).toBe(429);
    expect(r4.body).not.toHaveProperty('access_token');

    vi.setSystemTime(new Date(MARTES_10.getTime() + 16 * 60000));
    const r5 = await login('admin@typica.bo', 'clave-admin-123');
    vi.setSystemTime(MARTES_10);
    expect(r5.status).toBe(200);
    tokens.admin = r5.body.access_token;
  });

  it('correo inexistente responde el mismo mensaje que la contraseña incorrecta', async () => {
    const r = await login('nadie@typica.bo', 'x');
    expect(r.status).toBe(401);
    expect(r.body.error.mensaje).toBe('Correo o contraseña incorrectos');
  });

  it('refresh con rotación: el refresh viejo ya no sirve', async () => {
    const r = await login('barista@typica.bo', 'clave-barista-123');
    const cookie = r.headers['set-cookie'][0].split(';')[0];
    expect(cookie).toMatch(/^typica_refresh=/);
    const nuevo = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(nuevo.status).toBe(200);
    expect(nuevo.body.access_token).toBeTruthy();
    const reuso = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(reuso.status).toBe(401);
    expect(reuso.body.error.codigo).toBe('REFRESH_REUTILIZADO');
  });

  it('sin sesión el panel responde 401 y el personal no ve reportes (403)', async () => {
    expect((await request(app).get('/api/admin/dashboard')).status).toBe(401);
    const r = await login('barista@typica.bo', 'clave-barista-123');
    tokens.personal = r.body.access_token;
    expect((await request(app).get('/api/admin/reportes/ventas').set('Authorization', `Bearer ${tokens.personal}`)).status).toBe(403);
    expect((await request(app).get('/api/admin/pedidos').set('Authorization', `Bearer ${tokens.personal}`)).status).toBe(200);
  });
});

describe('Panel (CP-02 y gestión)', () => {
  const auth = () => ({ Authorization: `Bearer ${tokens.admin}` });

  it('CP-02: cambiar el precio se ve en el menú y los pedidos anteriores conservan el suyo', async () => {
    const r = await request(app).patch(`/api/admin/productos/${ids.cap}`).set(auth()).send({ precio: 20 });
    expect(r.status).toBe(200);
    expect(r.body.precio).toBe(20);
    const menu = await request(app).get('/api/menu');
    expect(menu.body.categorias[0].productos[0].precio).toBe(20);
    const anterior = await request(app).get('/api/admin/pedidos/TYP-0001').set(auth());
    expect(anterior.body.items[0].precio_unitario).toBe(18);
    expect(anterior.body.cliente.telefono).toBe('59171234567');
    await request(app).patch(`/api/admin/productos/${ids.cap}`).set(auth()).send({ precio: 18 });
  });

  it('precio con 3 decimales responde 400', async () => {
    const r = await request(app).patch(`/api/admin/productos/${ids.cap}`).set(auth()).send({ precio: 18.555 });
    expect(r.status).toBe(400);
  });

  it('estados del pedido: transición inválida 409 y flujo completo hasta entregado', async () => {
    const mal = await request(app).patch('/api/admin/pedidos/TYP-0001').set('Authorization', `Bearer ${tokens.personal}`).send({ estado: 'entregado' });
    expect(mal.status).toBe(409);
    expect(mal.body.error.detalles.permitidos).toEqual(['confirmado', 'cancelado']);
    for (const estado of ['confirmado', 'listo', 'entregado']) {
      const r = await request(app).patch('/api/admin/pedidos/TYP-0001').set('Authorization', `Bearer ${tokens.personal}`).send({ estado });
      expect(r.status).toBe(200);
    }
    const o = await Order.findOne({ numero: 'TYP-0001' }).lean();
    expect(o.historial_estados.map((h) => h.estado)).toEqual(['pendiente', 'confirmado', 'listo', 'entregado']);
    expect(o.fecha_entrega).toBeInstanceOf(Date);
  });

  it('una categoría con productos no se elimina (RN-06); una vacía sí', async () => {
    expect((await request(app).delete(`/api/admin/categorias/${ids.postres}`).set(auth())).status).toBe(409);
    expect((await request(app).delete(`/api/admin/categorias/${ids.vacia}`).set(auth())).status).toBe(204);
  });

  it('promociones: vigente en inicio y sin solapamiento (RN-08)', async () => {
    const p = await request(app).post('/api/admin/promociones').set(auth()).send({ titulo: 'Café + brownie', descripcion: 'Combo', producto_ids: [ids.cap, ids.bro], desde: '2026-12-01', hasta: '2026-12-15' });
    expect(p.status).toBe(201);
    const choque = await request(app).post('/api/admin/promociones').set(auth()).send({ titulo: 'Otra', descripcion: 'x', desde: '2026-12-10', hasta: '2026-12-20' });
    expect(choque.status).toBe(409);
    const inicio = await request(app).get('/api/inicio');
    expect(inicio.body.promocion.titulo).toBe('Café + brownie');
    ids.promo = p.body.id;
  });

  it('horarios: PUT valida y una excepción de feriado cierra el día', async () => {
    const semana = Array.from({ length: 7 }, (_, d) => ({ dia_semana: d, apertura: d === 0 ? null : '08:00', cierre: d === 0 ? null : '20:00' }));
    const mal = await request(app).put('/api/admin/horarios').set(auth()).send({ semana: semana.slice(0, 6) });
    expect(mal.status).toBe(422);
    const ok = await request(app).put('/api/admin/horarios').set(auth()).send({ semana, excepciones: [{ fecha: '2026-12-25', cerrado: true, motivo: 'Navidad' }] });
    expect(ok.status).toBe(200);
    expect(ok.body.excepciones).toEqual([{ fecha: '2026-12-25', cerrado: true, apertura: null, cierre: null, motivo: 'Navidad' }]);
    vi.setSystemTime(new Date('2026-12-25T14:00:00Z'));
    const e = await request(app).get('/api/horarios');
    vi.setSystemTime(MARTES_10);
    expect(e.body.estado.abierto).toBe(false);
  });

  it('usuarios: el admin crea una cuenta de personal que debe cambiar su clave', async () => {
    const r = await request(app).post('/api/admin/usuarios').set(auth()).send({ nombre: 'Caja', email: 'caja@typica.bo', rol: 'personal', clave_temporal: 'temporal-12345' });
    expect(r.status).toBe(201);
    expect(r.body).not.toHaveProperty('password_hash');
    const l = await login('caja@typica.bo', 'temporal-12345');
    const bloqueado = await request(app).get('/api/admin/pedidos').set('Authorization', `Bearer ${l.body.access_token}`);
    expect(bloqueado.body.error.codigo).toBe('CAMBIO_CLAVE_REQUERIDO');
    const c = await request(app).patch('/api/auth/clave').set('Authorization', `Bearer ${l.body.access_token}`).send({ actual: 'temporal-12345', nueva: 'nueva-clave-segura' });
    expect(c.status).toBe(200);
    expect((await request(app).get('/api/admin/pedidos').set('Authorization', `Bearer ${c.body.access_token}`)).status).toBe(200);
  });
});

describe('Reportes e importación de caja (RF-16 a RF-18)', () => {
  const auth = () => ({ Authorization: `Bearer ${tokens.admin}` });

  it('importa el CSV de caja y reporta filas con error', async () => {
    const csv = 'fecha;franja;producto;cantidad;monto\n2026-12-01;manana;Cappuccino;10;180\n2026-12-01;tarde;Brownie;4;60\n2026-12-01;tarde;Torta;1;10\n';
    const r = await request(app).post('/api/admin/importar/ventas').set(auth()).attach('archivo', Buffer.from(csv), 'caja.csv');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ insertadas: 2, fechas: ['2026-12-01'] });
    expect(r.body.errores).toHaveLength(1);
    // Reimportar la misma fecha reemplaza sus filas.
    const r2 = await request(app).post('/api/admin/importar/ventas').set(auth()).attach('archivo', Buffer.from(csv), 'caja.csv');
    expect(r2.body.insertadas).toBe(2);
    expect(await models.CashSale.countDocuments()).toBe(2);
  });

  it('ventas del día separan web (pedido entregado) y caja', async () => {
    const r = await request(app).get('/api/admin/reportes/ventas').set(auth()).query({ desde: '2026-12-01', hasta: '2026-12-01' });
    expect(r.status).toBe(200);
    expect(r.body.totales).toMatchObject({ web: { monto: 51, unidades: 3, pedidos: 1 }, caja: { monto: 240, unidades: 14 }, total: { monto: 291, unidades: 17 } });
  });

  it('más vendidos, franjas y ticket promedio', async () => {
    const mv = await request(app).get('/api/admin/reportes/mas_vendidos').set(auth()).query({ desde: '2026-12-01', hasta: '2026-12-01' });
    expect(mv.body.productos[0]).toMatchObject({ posicion: 1, nombre: 'Cappuccino', unidades: 12, monto: 216 });
    const fr = await request(app).get('/api/admin/reportes/franjas').set(auth()).query({ desde: '2026-12-01', hasta: '2026-12-01' });
    expect(fr.body.franja_pico).toBe('manana');
    expect(fr.body.franjas.find((f) => f.franja === 'manana').unidades).toBe(13);
    const tp = await request(app).get('/api/admin/reportes/ticket_promedio').set(auth()).query({ desde: '2026-12-01', hasta: '2026-12-01' });
    expect(tp.body).toMatchObject({ pedidos: 1, ticket_promedio: 51 });
  });

  it('exporta CSV con BOM y separador ";"', async () => {
    const r = await request(app).get('/api/admin/reportes/mas_vendidos').set(auth()).query({ desde: '2026-12-01', hasta: '2026-12-01', formato: 'csv' });
    expect(r.headers['content-type']).toMatch(/text\/csv/);
    expect(r.text.startsWith('﻿Posición;Producto')).toBe(true);
    expect(r.text).toContain('1;Cappuccino;Cafés calientes;12;216');
  });

  it('reporte de agotados y de promoción', async () => {
    const ag = await request(app).get('/api/admin/reportes/agotados').set(auth()).query({ desde: '2026-12-01', hasta: '2026-12-01' });
    expect(ag.body.productos[0]).toMatchObject({ nombre: 'Brownie', veces: 1 });
    const pr = await request(app).get('/api/admin/reportes/promocion').set(auth()).query({ promocion_id: ids.promo });
    expect(pr.status).toBe(200);
    expect(pr.body.durante.unidades).toBe(17);
  });

  it('dashboard con KPI (RF-16)', async () => {
    const r = await request(app).get('/api/admin/dashboard').set(auth());
    expect(r.status).toBe(200);
    expect(r.body.ventas_hoy.monto).toBe(291);
    expect(r.body.producto_mas_vendido.nombre).toBe('Cappuccino');
    expect(r.body.franja_pico.franja).toBe('manana');
    expect(r.body).toHaveProperty('pedidos_en_curso');
  });
});

describe('Servicio de IA (RF-05, RF-19, RF-20, RNF-09)', () => {
  const auth = () => ({ Authorization: `Bearer ${tokens.admin}` });

  it('con la IA caída: asistente 503, entrenar 503, y el resto del panel sigue funcionando', async () => {
    iaActiva = false;
    const a = await request(app).post('/api/admin/asistente').set(auth()).send({ mensaje: '¿Cuánto vendimos hoy?' });
    expect(a.status).toBe(503);
    expect(a.body.error.codigo).toBe('IA_ERROR');
    expect((await request(app).post('/api/admin/predicciones/entrenar').set(auth())).status).toBe(503);
    expect((await request(app).get('/api/admin/reportes/ventas').set(auth())).status).toBe(200);
  });

  it('el job semanal guarda la referencia local si la IA no responde', async () => {
    const f = await PrediccionService.entrenar({ usarRespaldo: true });
    expect(f.origen).toBe('referencia');
    const r = await request(app).get('/api/admin/predicciones').set(auth());
    expect(r.body).toMatchObject({ disponible: true, origen: 'referencia', etiqueta: 'Referencia' });
  });

  it('asistente: la cifra sale del reporte, no del modelo', async () => {
    iaActiva = true;
    const r = await request(app).post('/api/admin/asistente').set(auth()).send({ mensaje: '¿Cuánto vendimos hoy?' });
    expect(r.status).toBe(200);
    expect(r.body.consulta).toBe('ventas_periodo');
    expect(r.body.datos.totales.total.monto).toBe(291);
    expect(r.body.texto).toBe('Hoy se vendieron Bs 291.');
    expect(r.body.enlace_reporte).toBe('/admin/reportes?tipo=ventas');
  });

  it('asistente: pregunta fuera del catálogo se responde con la limitación', async () => {
    const r = await request(app).post('/api/admin/asistente').set(auth()).send({ mensaje: '¿Cuál es el teléfono del cliente Juan?' });
    expect(r.status).toBe(200);
    expect(r.body.consulta).toBeNull();
    expect(r.body.consultas_disponibles).toHaveLength(10);
  });

  it('entrenamiento con la IA activa guarda origen "modelo"', async () => {
    const f = await PrediccionService.entrenar();
    expect(f.origen).toBe('modelo');
    expect(f.predicciones.length).toBeGreaterThan(0);
    const r = await request(app).get('/api/admin/predicciones').set(auth()).query({ franja: 'manana' });
    expect(r.body.etiqueta).toBe('Modelo');
    expect(r.body.predicciones.every((p) => p.franja === 'manana' && p.nombre)).toBe(true);
    expect(await Forecast.countDocuments()).toBe(2);
  });

  it('sugerencias: recalcula con la IA y el detalle muestra productos disponibles', async () => {
    const r = await request(app).post('/api/admin/recomendaciones/recalcular').set(auth());
    expect(r.body.origen).toBe('ia');
    const s = await request(app).get(`/api/productos/${ids.cap}/sugerencias`);
    expect(s.body.productos.map((p) => p.nombre)).toEqual(['Brownie']);
  });
});
