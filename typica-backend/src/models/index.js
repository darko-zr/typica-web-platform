// Modelos de Mongoose según el TRD v2.0, sección 3 (modelo de datos).
// Colecciones en inglés; campos en español. Todas llevan createdAt y updatedAt.
import mongoose from 'mongoose';
import { jsonLimpio } from './plugins.js';
import { ESTADOS_PEDIDO, CLAVES_FRANJA, ROLES } from '../config/constantes.js';

// Las colecciones e índices se crean después de conectar (ver crearIndices en config/db.js),
// no al compilar los modelos, porque bufferCommands está desactivado.
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);

const { Schema, model } = mongoose;
const { ObjectId, Decimal128 } = Schema.Types;
const opciones = { timestamps: true };

// ---------------------------------------------------------------- users
const sesionSchema = new Schema(
  { jti: { type: String, required: true }, expira: { type: Date, required: true }, creada: { type: Date, default: Date.now } },
  { _id: false }
);

const userSchema = new Schema(
  {
    nombre: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true },
    rol: { type: String, enum: Object.values(ROLES), required: true },
    intentos_fallidos: { type: Number, default: 0 },
    bloqueado_hasta: { type: Date, default: null },
    activo: { type: Boolean, default: true },
    debe_cambiar_clave: { type: Boolean, default: false },
    sesiones: { type: [sesionSchema], default: [] },
    ultimo_acceso: { type: Date, default: null },
    ultimo_ip: { type: String, default: null },
    // Verificación en dos pasos (obligatoria para superadmin). El secreto se guarda cifrado con AES-256-GCM.
    totp: {
      secreto_cifrado: { type: String, default: null },
      activo: { type: Boolean, default: false },
      ultimo_paso: { type: Number, default: -1 },
      pendiente_cifrado: { type: String, default: null }, // secreto en proceso de activación
    },
    codigos_recuperacion: { type: [String], default: [] }, // hashes SHA-256 de un solo uso
  },
  opciones
);
jsonLimpio(userSchema, { ocultar: ['password_hash', 'sesiones', 'totp', 'codigos_recuperacion'] });

// ---------------------------------------------------------------- categories
const categorySchema = new Schema(
  {
    nombre: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    orden: { type: Number, default: 0 },
    activa: { type: Boolean, default: true },
  },
  opciones
);
jsonLimpio(categorySchema);

// ---------------------------------------------------------------- products
const productSchema = new Schema(
  {
    nombre: { type: String, required: true, trim: true },
    descripcion: { type: String, default: '', trim: true },
    categoria_id: { type: ObjectId, ref: 'Category', required: true },
    precio: { type: Decimal128, required: true },
    imagen: { type: String, default: null }, // public_id en Cloudinary
    disponible: { type: Boolean, default: true },
    de_temporada: { type: Boolean, default: false },
    destacado: {
      type: new Schema({ desde: Date, hasta: Date, orden: { type: Number, default: 0 } }, { _id: false }),
      default: null,
    },
    activo: { type: Boolean, default: true },
  },
  opciones
);
productSchema.index({ activo: 1, categoria_id: 1, disponible: 1 });
productSchema.index({ nombre: 'text', descripcion: 'text' }, { default_language: 'spanish' });
jsonLimpio(productSchema);

// ---------------------------------------------------------------- promotions
const promotionSchema = new Schema(
  {
    titulo: { type: String, required: true, trim: true },
    descripcion: { type: String, required: true, trim: true },
    imagen: { type: String, default: null },
    producto_ids: [{ type: ObjectId, ref: 'Product' }],
    desde: { type: Date, required: true },
    hasta: { type: Date, required: true },
  },
  opciones
);
promotionSchema.index({ desde: 1, hasta: 1 });
jsonLimpio(promotionSchema);

// ---------------------------------------------------------------- business_hours
const excepcionSchema = new Schema(
  {
    fecha: { type: String, required: true }, // YYYY-MM-DD en hora del negocio
    cerrado: { type: Boolean, default: false },
    apertura: { type: String, default: null },
    cierre: { type: String, default: null },
    motivo: { type: String, default: '' },
  },
  { _id: false }
);
const businessHoursSchema = new Schema(
  {
    dia_semana: { type: Number, min: 0, max: 6, required: true, unique: true },
    apertura: { type: String, default: null }, // HH:mm; null = no abre
    cierre: { type: String, default: null },
    excepciones: { type: [excepcionSchema], default: [] },
  },
  { ...opciones, collection: 'business_hours' }
);
jsonLimpio(businessHoursSchema);

// ---------------------------------------------------------------- customers
const customerSchema = new Schema(
  {
    nombre: { type: String, required: true, trim: true },
    telefono: { type: String, required: true, unique: true },
    consentimiento: {
      aceptado: { type: Boolean, required: true },
      fecha: { type: Date, required: true },
      version_aviso: { type: String, required: true },
    },
    origen_utm: { source: String, medium: String, campaign: String },
  },
  opciones
);
jsonLimpio(customerSchema);

// ---------------------------------------------------------------- orders
const itemSchema = new Schema(
  {
    producto_id: { type: ObjectId, ref: 'Product', required: true },
    nombre: { type: String, required: true },
    cantidad: { type: Number, required: true, min: 1 },
    precio_unitario: { type: Decimal128, required: true },
  },
  { _id: false }
);
const historialSchema = new Schema(
  { estado: { type: String, enum: ESTADOS_PEDIDO }, fecha: { type: Date, default: Date.now }, usuario_id: { type: ObjectId, ref: 'User', default: null } },
  { _id: false }
);
const orderSchema = new Schema(
  {
    numero: { type: String, required: true, unique: true },
    cliente_id: { type: ObjectId, ref: 'Customer', required: true },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    total: { type: Decimal128, required: true },
    hora_recojo: { type: Date, required: true },
    estado: { type: String, enum: ESTADOS_PEDIDO, default: 'pendiente' },
    historial_estados: { type: [historialSchema], default: [] },
    fecha_entrega: { type: Date, default: null },
    origen_utm: { source: String, medium: String, campaign: String },
    ga_client_id: { type: String, default: null },
    idempotency_key: { type: String, required: true, unique: true },
    mensaje_whatsapp: { type: String, required: true },
  },
  opciones
);
orderSchema.index({ estado: 1, createdAt: -1 });
orderSchema.index({ fecha_entrega: 1 }, { partialFilterExpression: { fecha_entrega: { $type: 'date' } } });
jsonLimpio(orderSchema, { ocultar: ['idempotency_key', 'ga_client_id'] });

// ---------------------------------------------------------------- cash_sales
const cashSaleSchema = new Schema(
  {
    fecha: { type: String, required: true }, // YYYY-MM-DD
    franja: { type: String, enum: CLAVES_FRANJA, required: true },
    producto_id: { type: ObjectId, ref: 'Product', required: true },
    cantidad: { type: Number, required: true, min: 0 },
    monto: { type: Decimal128, required: true },
    archivo_origen: { type: String, default: '' },
    importado_por: { type: ObjectId, ref: 'User', default: null },
  },
  { ...opciones, collection: 'cash_sales' }
);
cashSaleSchema.index({ fecha: 1, franja: 1, producto_id: 1 }, { unique: true });
jsonLimpio(cashSaleSchema);

// ---------------------------------------------------------------- availability_log
const availabilitySchema = new Schema(
  {
    producto_id: { type: ObjectId, ref: 'Product', required: true },
    agotado_desde: { type: Date, required: true },
    agotado_hasta: { type: Date, default: null },
    usuario_id: { type: ObjectId, ref: 'User', default: null },
  },
  { ...opciones, collection: 'availability_log' }
);
availabilitySchema.index({ producto_id: 1, agotado_desde: -1 });
jsonLimpio(availabilitySchema);

// ---------------------------------------------------------------- forecasts
const forecastSchema = new Schema(
  {
    fecha_entrenamiento: { type: Date, required: true },
    origen: { type: String, enum: ['modelo', 'referencia'], required: true },
    semanas_usadas: { type: Number, default: 0 },
    mae_modelo: { type: Number, default: null },
    mae_referencia: { type: Number, default: null },
    predicciones: [
      {
        _id: false,
        tipo: { type: String, enum: ['producto', 'categoria'] },
        clave: String, // id del producto o de la categoría
        fecha: String,
        franja: { type: String, enum: CLAVES_FRANJA },
        esperado: Number,
        minimo: Number,
        maximo: Number,
      },
    ],
  },
  opciones
);
forecastSchema.index({ fecha_entrenamiento: -1 });
jsonLimpio(forecastSchema);

// ---------------------------------------------------------------- recommendations
const recommendationSchema = new Schema(
  {
    producto_id: { type: ObjectId, ref: 'Product', required: true, unique: true },
    sugeridos: [{ _id: false, producto_id: { type: ObjectId, ref: 'Product' }, lift: Number, soporte: Number }],
    fecha_calculo: { type: Date, required: true },
    origen: { type: String, enum: ['pedidos', 'respaldo'], default: 'pedidos' },
  },
  opciones
);
jsonLimpio(recommendationSchema);

// ---------------------------------------------------------------- events
const eventSchema = new Schema(
  {
    tipo: { type: String, required: true },
    producto_id: { type: ObjectId, ref: 'Product', default: null },
    sesion: { type: String, default: null },
    datos: { type: Schema.Types.Mixed, default: {} },
    utm: { source: String, medium: String, campaign: String },
  },
  opciones
);
eventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 400 * 24 * 3600 });
jsonLimpio(eventSchema);

// ---------------------------------------------------------------- audit_logs
// Registro de auditoría encadenado: cada entrada guarda el hash de la anterior, así cualquier
// modificación o borrado en la base de datos se detecta al verificar la cadena.
const auditSchema = new Schema(
  {
    seq: { type: Number, required: true, unique: true },
    fecha: { type: Date, required: true },
    actor_id: { type: ObjectId, ref: 'User', default: null },
    actor_email: { type: String, default: null },
    actor_rol: { type: String, default: null },
    accion: { type: String, required: true },
    recurso: { type: String, default: null },
    recurso_id: { type: String, default: null },
    resultado: { type: String, enum: ['ok', 'fallo'], default: 'ok' },
    detalles: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: null },
    user_agent: { type: String, default: null },
    hash_prev: { type: String, required: true },
    hash: { type: String, required: true },
  },
  { collection: 'audit_logs', versionKey: false }
);
auditSchema.index({ fecha: -1 });
auditSchema.index({ actor_id: 1, fecha: -1 });
auditSchema.index({ accion: 1, fecha: -1 });
jsonLimpio(auditSchema);

// ---------------------------------------------------------------- site_settings
// Configuración global del sitio que administra el super admin (un solo documento).
const settingsSchema = new Schema(
  {
    _id: { type: String, default: 'global' },
    nombre_negocio: { type: String, default: 'Typica' },
    whatsapp_phone: { type: String, default: null }, // null = usa WHATSAPP_PHONE del entorno
    pedidos_habilitados: { type: Boolean, default: true },
    mensaje_pedidos_pausados: { type: String, default: 'Por el momento no estamos recibiendo pedidos en línea.' },
    modo_mantenimiento: { type: Boolean, default: false },
    mensaje_mantenimiento: { type: String, default: 'Estamos haciendo mejoras. Vuelve en unos minutos.' },
    aviso: {
      activo: { type: Boolean, default: false },
      texto: { type: String, default: '' },
      tipo: { type: String, enum: ['info', 'alerta'], default: 'info' },
    },
    funciones: {
      prediccion: { type: Boolean, default: null }, // null = usa la variable de entorno
      recomendaciones: { type: Boolean, default: null },
      asistente: { type: Boolean, default: null },
    },
    actualizado_por: { type: ObjectId, ref: 'User', default: null },
  },
  { collection: 'site_settings', timestamps: true, versionKey: false }
);
jsonLimpio(settingsSchema);

// ---------------------------------------------------------------- counters
const counterSchema = new Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } }, { versionKey: false });

export const User = model('User', userSchema);
export const Category = model('Category', categorySchema);
export const Product = model('Product', productSchema);
export const Promotion = model('Promotion', promotionSchema);
export const BusinessHours = model('BusinessHours', businessHoursSchema);
export const Customer = model('Customer', customerSchema);
export const Order = model('Order', orderSchema);
export const CashSale = model('CashSale', cashSaleSchema);
export const AvailabilityLog = model('AvailabilityLog', availabilitySchema);
export const Forecast = model('Forecast', forecastSchema);
export const Recommendation = model('Recommendation', recommendationSchema);
export const Event = model('Event', eventSchema);
export const Counter = model('Counter', counterSchema);
export const AuditLog = model('AuditLog', auditSchema);
export const SiteSettings = model('SiteSettings', settingsSchema);
