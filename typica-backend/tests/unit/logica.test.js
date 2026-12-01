import { describe, it, expect } from 'vitest';
import { partesLocales, localAUtc, franjaDeMinutos, lunesDeSemana, sumarDias, rangoUtc } from '../../src/utils/tiempo.js';
import { aCentavos, formatoBs, esPrecioValido } from '../../src/utils/dinero.js';
import { regexSinTildes, slugificar } from '../../src/utils/texto.js';
import { horarioEfectivo, estaAbiertoEn, ventanaRecojo, evaluarHoraRecojo } from '../../src/services/HorarioService.js';
import { construirMensaje, construirEnlace, numeroLimpio } from '../../src/services/WhatsAppService.js';
import { transicionValida, formatearNumero } from '../../src/services/PedidoService.js';
import { leerCsv, agrupar } from '../../src/services/ImportacionService.js';
import { calcularPares } from '../../src/services/RecomendacionService.js';
import { validarPlan, catalogoParaIA } from '../../src/services/AsistenteService.js';
import { referenciaLocal } from '../../src/services/PrediccionService.js';
import { detectarTipo } from '../../src/services/ImagenService.js';
import { telefonoBolivia, crearPedido } from '../../src/validators/esquemas.js';

describe('tiempo (America/La_Paz, UTC-4)', () => {
  it('convierte un instante a fecha y hora locales', () => {
    const p = partesLocales(new Date('2026-12-01T14:30:00Z'));
    expect(p).toMatchObject({ fecha: '2026-12-01', hora: '10:30', minutos: 630, diaSemana: 2 });
  });
  it('convierte hora local a UTC', () => {
    expect(localAUtc('2026-12-01', '10:30').toISOString()).toBe('2026-12-01T14:30:00.000Z');
  });
  it('rango de días locales en UTC', () => {
    const r = rangoUtc('2026-12-01', '2026-12-01');
    expect(r.inicio.toISOString()).toBe('2026-12-01T04:00:00.000Z');
    expect(r.fin.toISOString()).toBe('2026-12-02T04:00:00.000Z');
  });
  it('franjas: mañana < 11:00, mediodía < 15:00, tarde el resto', () => {
    expect(franjaDeMinutos(8 * 60)).toBe('manana');
    expect(franjaDeMinutos(10 * 60 + 59)).toBe('manana');
    expect(franjaDeMinutos(11 * 60)).toBe('mediodia');
    expect(franjaDeMinutos(15 * 60)).toBe('tarde');
  });
  it('lunes de la semana y suma de días', () => {
    expect(lunesDeSemana('2026-12-06')).toBe('2026-11-30'); // domingo
    expect(lunesDeSemana('2026-12-01')).toBe('2026-11-30');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('dinero', () => {
  it('centavos y formato Bs', () => {
    expect(aCentavos('18.00')).toBe(1800);
    expect(aCentavos(0.1 + 0.2)).toBe(30);
    expect(formatoBs(5100)).toBe('Bs 51,00');
    expect(formatoBs(123456)).toBe('Bs 1.234,56');
  });
  it('precio válido: mayor que 0 y máximo 2 decimales (RN-07)', () => {
    expect(esPrecioValido(18)).toBe(true);
    expect(esPrecioValido(18.5)).toBe(true);
    expect(esPrecioValido(18.555)).toBe(false);
    expect(esPrecioValido(0)).toBe(false);
  });
});

describe('texto', () => {
  it('busca sin tildes ni mayúsculas', () => {
    expect(regexSinTildes('cafe').test('Café americano')).toBe(true);
    expect(regexSinTildes('SANDWICH').test('Sándwich de jamón')).toBe(true);
    expect(slugificar('Métodos de filtrado')).toBe('metodos-de-filtrado');
  });
});

describe('HorarioService (RN-01)', () => {
  const doc = { apertura: '08:00', cierre: '20:00', excepciones: [{ fecha: '2026-12-25', cerrado: true, motivo: 'Navidad' }] };
  const h = horarioEfectivo(doc, '2026-12-01');

  it('excepción de feriado manda sobre el horario semanal', () => {
    expect(horarioEfectivo(doc, '2026-12-25')).toMatchObject({ abre: false, motivo: 'Navidad' });
  });
  it('abierto entre apertura y cierre', () => {
    expect(estaAbiertoEn(h, 7 * 60 + 59)).toBe(false);
    expect(estaAbiertoEn(h, 8 * 60)).toBe(true);
    expect(estaAbiertoEn(h, 20 * 60)).toBe(false);
  });
  it('ventana: ahora + 20 min (redondeado a 5) hasta cierre − 30 min', () => {
    expect(ventanaRecojo(h, 10 * 60 + 2, 20, 30)).toEqual({ desde: '10:25', hasta: '19:30' });
    expect(ventanaRecojo(h, 19 * 60 + 15, 20, 30)).toBeNull();
  });
  it('valida la hora de recojo', () => {
    expect(evaluarHoraRecojo(h, 10 * 60, '10:30', 20, 30).ok).toBe(true);
    expect(evaluarHoraRecojo(h, 10 * 60, '10:10', 20, 30).codigo).toBe('HORA_RECOJO_INVALIDA');
    expect(evaluarHoraRecojo(h, 10 * 60, '19:45', 20, 30).codigo).toBe('HORA_RECOJO_INVALIDA');
    expect(evaluarHoraRecojo(h, 21 * 60, '21:30', 20, 30).codigo).toBe('LOCAL_CERRADO');
    expect(evaluarHoraRecojo(h, 19 * 60 + 20, '19:50', 20, 30).codigo).toBe('FUERA_DE_HORARIO');
  });
});

describe('WhatsAppService (TRD 4.3)', () => {
  it('mensaje con número, productos, total y hora', () => {
    const msg = construirMensaje({
      numero: 'TYP-0012',
      nombre: 'Cliente Prueba',
      items: [
        { nombre: 'Cappuccino', cantidad: 2, precio_unitario: '18.00' },
        { nombre: 'Brownie', cantidad: 1, precio_unitario: '15.00' },
      ],
      total: '51.00',
      hora_recojo: '10:30',
    });
    expect(msg).toBe('Hola Typica, soy Cliente Prueba. Pedido TYP-0012: 2 x Cappuccino (Bs 36,00), 1 x Brownie (Bs 15,00). Total: Bs 51,00. Recojo a las 10:30.');
    expect(construirEnlace('Hola Typica', '+591 7123-4567')).toBe('https://wa.me/59171234567?text=Hola%20Typica');
    expect(numeroLimpio('+591 71234567')).toBe('59171234567');
  });
});

describe('Pedidos', () => {
  it('número correlativo TYP-0001', () => {
    expect(formatearNumero(1)).toBe('TYP-0001');
    expect(formatearNumero(12345)).toBe('TYP-12345');
  });
  it('transiciones válidas', () => {
    expect(transicionValida('pendiente', 'confirmado')).toBe(true);
    expect(transicionValida('pendiente', 'entregado')).toBe(false);
    expect(transicionValida('listo', 'entregado')).toBe(true);
    expect(transicionValida('entregado', 'cancelado')).toBe(false);
  });
  it('teléfono boliviano se normaliza con 591', () => {
    expect(telefonoBolivia.parse('71234567')).toBe('59171234567');
    expect(telefonoBolivia.parse('+591 7123-4567')).toBe('59171234567');
    expect(telefonoBolivia.safeParse('12345').success).toBe(false);
  });
  it('el consentimiento es obligatorio (RNF-07)', () => {
    const base = { items: [{ producto_id: '507f1f77bcf86cd799439011', cantidad: 1 }], nombre: 'A', telefono: '71234567', hora_recojo: '10:30' };
    expect(crearPedido.safeParse({ ...base, consentimiento: false }).success).toBe(false);
    expect(crearPedido.safeParse({ ...base, consentimiento: true }).success).toBe(true);
    expect(crearPedido.safeParse({ ...base, consentimiento: true, items: [{ producto_id: '507f1f77bcf86cd799439011', cantidad: 11 }] }).success).toBe(false);
  });
});

describe('Importación de caja (RF-18)', () => {
  const productos = [
    { _id: '507f1f77bcf86cd799439011', nombre: 'Cappuccino', precio: '18.00' },
    { _id: '507f1f77bcf86cd799439012', nombre: 'Brownie', precio: '15.00' },
  ];
  it('lee CSV con ";" , fechas DD/MM/YYYY, hora o franja y reporta errores por fila', () => {
    const csv = '﻿Fecha;Hora;Producto;Cantidad;Monto\n01/12/2026;09:15;cappuccino;3;54\n2026-12-01;mañana;Brownie;2;\n2026-12-01;tarde;Torta;1;10\nxx;tarde;Brownie;1;15\n';
    const csv2 = csv.replace('Hora', 'Franja').replace('09:15', 'manana');
    const { validas, errores } = leerCsv(csv2, productos);
    expect(validas).toHaveLength(2);
    expect(validas[0]).toMatchObject({ fecha: '2026-12-01', franja: 'manana', cantidad: 3, centavos: 5400 });
    expect(validas[1]).toMatchObject({ centavos: 3000 }); // sin monto: precio × cantidad
    expect(errores.map((e) => e.fila)).toEqual([4, 5]);
  });
  it('convierte hora a franja', () => {
    const { validas } = leerCsv('fecha,hora,producto,cantidad\n2026-12-01,16:00,Brownie,1\n', productos);
    expect(validas[0].franja).toBe('tarde');
  });
  it('agrupa filas repetidas', () => {
    const r = agrupar([
      { fecha: 'f', franja: 'manana', producto_id: 'a', cantidad: 1, centavos: 100 },
      { fecha: 'f', franja: 'manana', producto_id: 'a', cantidad: 2, centavos: 200 },
    ]);
    expect(r).toEqual([{ fecha: 'f', franja: 'manana', producto_id: 'a', cantidad: 3, centavos: 300 }]);
  });
  it('rechaza un CSV sin columnas obligatorias', () => {
    expect(() => leerCsv('fecha,producto\n2026-12-01,Brownie\n', productos)).toThrow(/Faltan columnas/);
  });
});

describe('Sugerencias (RF-05)', () => {
  it('soporte mínimo y lift', () => {
    const pedidos = [...Array(6).fill(['cafe', 'brownie']), ...Array(4).fill(['te']), ['cafe']];
    const r = calcularPares(pedidos, 5, 3);
    const cafe = r.find((x) => x.producto_id === 'cafe');
    expect(cafe.sugeridos[0]).toMatchObject({ producto_id: 'brownie', soporte: 6 });
    expect(cafe.sugeridos[0].lift).toBeGreaterThan(1);
    expect(r.find((x) => x.producto_id === 'te')).toBeUndefined();
  });
});

describe('Asistente (RF-20)', () => {
  it('acepta solo consultas del catálogo con parámetros válidos', () => {
    expect(validarPlan({ consulta: 'ventas_periodo', parametros: { desde: '2026-12-01', hasta: '2026-12-07' } }).ok).toBe(true);
    expect(validarPlan({ consulta: 'borrar_todo', parametros: {} }).ok).toBe(false);
    expect(validarPlan({ consulta: 'ventas_periodo', parametros: { desde: 'ayer' } }).ok).toBe(false);
    expect(validarPlan({ consulta: null }).fuera).toBe(true);
  });
  it('el catálogo tiene 10 consultas con JSON Schema', () => {
    const c = catalogoParaIA();
    expect(c).toHaveLength(10);
    expect(c[0].parametros.type).toBe('object');
  });
});

describe('Predicción: referencia local (RF-19)', () => {
  it('promedia la misma franja de las últimas 4 semanas', () => {
    const historial = [7, 14, 21, 28].map((d, i) => ({ clave: 'p1', fecha: sumarDias('2026-12-08', -d), franja: 'manana', unidades: [10, 20, 30, 40][i] }));
    const [r] = referenciaLocal(historial, [{ tipo: 'producto', clave: 'p1', fecha: '2026-12-08', franja: 'manana' }]);
    expect(r).toMatchObject({ esperado: 25, minimo: 10, maximo: 40 });
  });
});

describe('Imágenes (RF-13)', () => {
  it('detecta el tipo real por los primeros bytes', () => {
    expect(detectarTipo(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('jpg');
    expect(detectarTipo(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]))).toBe('webp');
    expect(detectarTipo(Buffer.from('GIF89a......'))).toBeNull();
  });
});
