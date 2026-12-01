// Esquemas Zod de entrada para todas las rutas (TRD 4, convenciones).
import { z } from 'zod';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { ESTADOS_PEDIDO, EVENTOS_PUBLICOS, CLAVES_FRANJA, ROLES_ASIGNABLES, ASISTENTE_MAX_CARACTERES } from '../config/constantes.js';
import { REGEX_FECHA, REGEX_HORA } from '../utils/tiempo.js';
import { esPrecioValido } from '../utils/dinero.js';
import { TIPOS_REPORTE } from '../services/ReporteService.js';

// Mensajes de validación en español.
z.config(z.locales.es());

export const objectId = z.string().refine((v) => mongoose.isValidObjectId(v) && /^[a-f\d]{24}$/i.test(v), 'Identificador inválido');
const fecha = z.string().regex(REGEX_FECHA, 'Usa el formato YYYY-MM-DD');
const hora = z.string().regex(REGEX_HORA, 'Usa el formato HH:mm');
const texto = (max) => z.string().trim().min(1, 'Es obligatorio').max(max);
const utm = z
  .object({ source: z.string().max(100).optional(), medium: z.string().max(100).optional(), campaign: z.string().max(100).optional() })
  .partial()
  .optional();
const precio = z.coerce.number().refine(esPrecioValido, 'El precio debe ser mayor que 0 y tener como máximo 2 decimales');
const booleano = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);
const lista = (valores) =>
  z
    .string()
    .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
    .pipe(z.array(z.enum(valores)));

export const params = {
  id: z.object({ id: objectId }),
  numero: z.object({ numero: z.string().regex(/^TYP-\d{4,}$/i, 'Número de pedido inválido') }),
  tipoReporte: z.object({ tipo: z.enum(TIPOS_REPORTE) }),
};

// ---------------------------------------------------------------- públicos
export const busqueda = z.object({ q: texto(80) });

const item = z.object({ producto_id: objectId, cantidad: z.number().int().min(1).max(env.PEDIDO_MAX_CANTIDAD) });

export const verificarCarrito = z.object({ items: z.array(item).min(1, 'El carrito está vacío').max(50) });

// Bolivia: 8 dígitos (celular empieza con 6 o 7); se acepta con o sin prefijo 591.
export const telefonoBolivia = z
  .string()
  .transform((v) => v.replace(/[\s\-()+]/g, ''))
  .refine((v) => /^(591)?[2-7]\d{7}$/.test(v), 'Teléfono inválido. Usa 8 dígitos, por ejemplo 71234567')
  .transform((v) => (v.startsWith('591') ? v : `591${v}`));

export const crearPedido = z.object({
  items: z.array(item).min(1, 'El carrito está vacío').max(50),
  nombre: texto(60),
  telefono: telefonoBolivia,
  hora_recojo: hora,
  consentimiento: z.literal(true, { error: 'Debes aceptar el aviso de privacidad' }),
  utm,
  ga_client_id: z.string().max(100).optional(),
});

export const evento = z.object({
  tipo: z.enum(EVENTOS_PUBLICOS),
  producto_id: objectId.optional(),
  sesion: z.string().max(100).optional(),
  datos: z.record(z.string(), z.union([z.string().max(200), z.number(), z.boolean(), z.array(z.string().max(100)).max(50)])).optional(),
  utm,
});

// ---------------------------------------------------------------- auth
export const login = z.object({ email: z.string().trim().email('Correo inválido').max(120), clave: z.string().min(1).max(200) });
export const cambiarClave = z.object({
  actual: z.string().min(1).max(200),
  nueva: z.string().min(10, 'La contraseña nueva debe tener al menos 10 caracteres').max(200),
});

// ---------------------------------------------------------------- panel
const destacado = z
  .object({ desde: fecha, hasta: fecha, orden: z.number().int().min(0).default(0) })
  .refine((d) => d.desde <= d.hasta, 'La fecha "desde" debe ser anterior o igual a "hasta"')
  .nullable();

export const crearProducto = z.object({
  nombre: texto(80),
  descripcion: z.string().trim().max(400).default(''),
  categoria_id: objectId,
  precio,
  disponible: z.boolean().default(true),
  de_temporada: z.boolean().default(false),
  destacado: destacado.optional(),
  activo: z.boolean().default(true),
});
export const editarProducto = z
  .object({
    nombre: texto(80),
    descripcion: z.string().trim().max(400),
    categoria_id: objectId,
    precio,
    de_temporada: z.boolean(),
    destacado,
    activo: z.boolean(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'No hay cambios');
export const disponibilidad = z.object({ disponible: z.boolean() });
export const listarProductos = z.object({ categoria: objectId.optional(), q: z.string().max(80).optional(), incluir_inactivos: booleano.optional() });

export const crearCategoria = z.object({ nombre: texto(60), orden: z.number().int().min(0).default(0), activa: z.boolean().default(true) });
export const editarCategoria = z
  .object({ nombre: texto(60), orden: z.number().int().min(0), activa: z.boolean() })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'No hay cambios');

export const listarPedidos = z.object({
  estado: lista(ESTADOS_PEDIDO).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  q: z.string().max(20).optional(),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});
export const cambiarEstadoPedido = z.object({ estado: z.enum(ESTADOS_PEDIDO) });

export const crearPromocion = z
  .object({
    titulo: texto(80),
    descripcion: texto(400),
    producto_ids: z.array(objectId).max(50).default([]),
    desde: fecha,
    hasta: fecha,
  })
  .refine((d) => d.desde <= d.hasta, 'La fecha de inicio debe ser anterior o igual a la de fin');
export const editarPromocion = z
  .object({ titulo: texto(80), descripcion: texto(400), producto_ids: z.array(objectId).max(50), desde: fecha, hasta: fecha })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'No hay cambios');

export const horarios = z.object({
  semana: z
    .array(z.object({ dia_semana: z.number().int().min(0).max(6), apertura: hora.nullable(), cierre: hora.nullable() }))
    .length(7, 'Envía los 7 días de la semana (0 = domingo ... 6 = sábado)')
    .refine((s) => new Set(s.map((d) => d.dia_semana)).size === 7, 'Cada día de la semana debe aparecer una vez')
    .refine((s) => s.every((d) => (d.apertura === null) === (d.cierre === null)), 'Apertura y cierre van juntos (ambos o ninguno)'),
  excepciones: z
    .array(z.object({ fecha, cerrado: z.boolean().default(false), apertura: hora.nullable().optional(), cierre: hora.nullable().optional(), motivo: z.string().max(80).default('') }))
    .max(100)
    .default([]),
});

export const filtrosReporte = z
  .object({
    desde: fecha.optional(),
    hasta: fecha.optional(),
    agrupar: z.enum(['dia', 'semana', 'mes']).optional(),
    origen: z.enum(['web', 'caja', 'todos']).optional(),
    categoria: objectId.optional(),
    producto: objectId.optional(),
    promocion_id: objectId.optional(),
    limite: z.coerce.number().int().min(1).max(100).optional(),
    formato: z.enum(['json', 'csv']).default('json'),
  });

export const dashboard = z.object({ periodo: z.enum(['hoy', 'semana', 'mes']).default('semana') });

export const consultarPrediccion = z.object({ producto: objectId.optional(), categoria: objectId.optional(), fecha: fecha.optional(), franja: z.enum(CLAVES_FRANJA).optional() });

export const asistente = z.object({ mensaje: z.string().trim().min(2, 'Escribe una pregunta').max(ASISTENTE_MAX_CARACTERES, `Máximo ${ASISTENTE_MAX_CARACTERES} caracteres`) });

export const crearUsuario = z.object({
  nombre: texto(80),
  email: z.string().trim().email('Correo inválido').max(120),
  rol: z.enum(ROLES_ASIGNABLES),
  clave_temporal: z.string().min(10, 'Mínimo 10 caracteres').max(200),
});
export const editarUsuario = z
  .object({ nombre: texto(80), rol: z.enum(ROLES_ASIGNABLES), activo: z.boolean() })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'No hay cambios');

// ---------------------------------------------------------------- super admin
const codigo6 = z.string().regex(/^\d{6}$/, 'El código tiene 6 dígitos');

export const super_ = {
  login: z.object({ email: z.string().trim().email('Correo inválido').max(120), clave: z.string().min(1).max(200) }),
  dosPasos: z
    .object({
      token_temporal: z.string().min(10).max(2000),
      codigo: codigo6.optional(),
      codigo_recuperacion: z.string().trim().regex(/^[A-Fa-f0-9]{5}-[A-Fa-f0-9]{5}$/, 'Formato XXXXX-XXXXX').optional(),
    })
    .refine((d) => Boolean(d.codigo) !== Boolean(d.codigo_recuperacion), 'Envía el código de la app o un código de recuperación'),
  activar: z.object({ token_temporal: z.string().min(10).max(2000), codigo: codigo6 }),
  cambiarClave: z.object({
    actual: z.string().min(1).max(200),
    nueva: z
      .string()
      .min(12, 'Mínimo 12 caracteres')
      .max(200)
      .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v), 'Debe tener mayúsculas, minúsculas y números'),
  }),
  listarUsuarios: z.object({ rol: z.enum(['superadmin', ...ROLES_ASIGNABLES]).optional(), q: z.string().max(80).optional() }),
  crearUsuario: z.object({ nombre: texto(80), email: z.string().trim().email('Correo inválido').max(120), rol: z.enum(ROLES_ASIGNABLES) }),
  editarUsuario: z
    .object({ nombre: texto(80), rol: z.enum(ROLES_ASIGNABLES), activo: z.boolean() })
    .partial()
    .refine((d) => Object.keys(d).length > 0, 'No hay cambios'),
  configuracion: z
    .object({
      nombre_negocio: texto(60),
      whatsapp_phone: z
        .string()
        .transform((v) => v.replace(/\D/g, ''))
        .refine((v) => /^591[2-7]\d{7}$/.test(v), 'Número inválido: usa 591 seguido de 8 dígitos')
        .nullable(),
      pedidos_habilitados: z.boolean(),
      mensaje_pedidos_pausados: texto(200),
      modo_mantenimiento: z.boolean(),
      mensaje_mantenimiento: texto(200),
      aviso: z.object({ activo: z.boolean(), texto: z.string().trim().max(200), tipo: z.enum(['info', 'alerta']) }).partial(),
      funciones: z.object({ prediccion: z.boolean().nullable(), recomendaciones: z.boolean().nullable(), asistente: z.boolean().nullable() }).partial(),
    })
    .partial()
    .refine((d) => Object.keys(d).length > 0, 'No hay cambios'),
  auditoria: z.object({
    desde: fecha.optional(),
    hasta: fecha.optional(),
    actor: z.string().max(120).optional(),
    accion: z.string().max(80).optional(),
    resultado: z.enum(['ok', 'fallo']).optional(),
    pagina: z.coerce.number().int().min(1).default(1),
    limite: z.coerce.number().int().min(1).max(200).default(50),
    formato: z.enum(['json', 'csv']).default('json'),
  }),
};
