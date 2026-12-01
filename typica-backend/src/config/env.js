// Carga y valida las variables de entorno (TRD 4.6).
// En desarrollo se lee el archivo .env de la raíz si existe.
import { z } from 'zod';

try {
  process.loadEnvFile?.();
} catch {
  // Sin archivo .env: se usan las variables del sistema (Render, Vercel, CI).
}

const bool = (def) =>
  z
    .enum(['true', 'false', '1', '0'])
    .default(def ? 'true' : 'false')
    .transform((v) => v === 'true' || v === '1');

const int = (def) => z.coerce.number().int().nonnegative().default(def);

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: int(4000),
  MONGODB_URI: z.string().default(''),

  JWT_SECRET: z.string().default(''),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  LOGIN_MAX_INTENTOS: int(3),
  LOGIN_BLOQUEO_MIN: int(15),

  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  // strict solo si frontend y API comparten dominio (p. ej. typica.com.bo y api.typica.com.bo).
  COOKIE_SAMESITE: z.enum(['strict', 'lax', 'none', '']).default(''),

  WHATSAPP_PHONE: z.string().default('591XXXXXXXX'),
  TZ_NEGOCIO: z.string().default('America/La_Paz'),
  PEDIDO_MIN_ANTICIPACION_MIN: int(20),
  PEDIDO_MARGEN_CIERRE_MIN: int(30),
  PEDIDO_MAX_CANTIDAD: int(10),

  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),
  CLOUDINARY_CARPETA: z.string().default('typica/dev'),

  AI_SERVICE_URL: z.string().default('http://localhost:8000'),
  AI_SERVICE_TOKEN: z.string().default(''),
  AI_TIMEOUT_MS: int(8000),
  FEATURE_PREDICCION: bool(true),
  FEATURE_RECOMENDACIONES: bool(true),
  FEATURE_ASISTENTE: bool(true),
  ML_MIN_SEMANAS: int(8),
  // Categoría complementaria para el respaldo de sugerencias: {"cafes-calientes":"postres"}
  CATEGORIAS_COMPLEMENTARIAS: z.string().default('{}'),

  GA4_MEASUREMENT_ID: z.string().default(''),
  GA4_API_SECRET: z.string().default(''),

  // ---------------- Super Admin (portal /superadmin)
  SUPER_PANEL_HABILITADO: bool(true),
  SUPER_JWT_SECRET: z.string().default(''),
  // 32 bytes en base64 o hex para cifrar los secretos 2FA (AES-256-GCM).
  SUPER_CLAVE_CIFRADO: z.string().default(''),
  SUPER_ACCESS_TTL: z.string().default('10m'),
  SUPER_SESION_MAX_HORAS: int(8),
  SUPER_MAX_INTENTOS: int(3),
  SUPER_BLOQUEO_MIN: int(30),
  // IPs permitidas para el portal, separadas por coma. Vacío = cualquier IP.
  SUPER_IPS_PERMITIDAS: z.string().default(''),

  JOBS_ACTIVOS: bool(true),
  CREAR_INDICES: bool(true),
  LOG_LEVEL: z.string().default('info'),
});

const resultado = esquema.safeParse(process.env);
if (!resultado.success) {
  console.error('Variables de entorno inválidas:', resultado.error.issues);
  process.exit(1);
}

const env = resultado.data;

if (env.NODE_ENV === 'production') {
  const obligatorias = ['MONGODB_URI', 'JWT_SECRET'];
  if (env.SUPER_PANEL_HABILITADO) obligatorias.push('SUPER_JWT_SECRET', 'SUPER_CLAVE_CIFRADO');
  const faltantes = obligatorias.filter((k) => !env[k]);
  if (faltantes.length) {
    console.error(`Faltan variables obligatorias en producción: ${faltantes.join(', ')}`);
    process.exit(1);
  }
  if (env.JWT_SECRET.length < 32 || (env.SUPER_PANEL_HABILITADO && env.SUPER_JWT_SECRET.length < 32)) {
    console.error('JWT_SECRET y SUPER_JWT_SECRET deben tener al menos 32 caracteres en producción.');
    process.exit(1);
  }
  if (env.SUPER_PANEL_HABILITADO && env.SUPER_JWT_SECRET === env.JWT_SECRET) {
    console.error('SUPER_JWT_SECRET debe ser distinto de JWT_SECRET.');
    process.exit(1);
  }
}

if (!env.JWT_SECRET) {
  // Solo para desarrollo y pruebas locales.
  env.JWT_SECRET = 'clave-de-desarrollo-no-usar-en-produccion-0123456789';
}
if (!env.SUPER_JWT_SECRET) env.SUPER_JWT_SECRET = 'clave-super-de-desarrollo-no-usar-en-produccion-987654';
if (!env.SUPER_CLAVE_CIFRADO) env.SUPER_CLAVE_CIFRADO = 'ZGVzYXJyb2xsby1zb2xvLW5vLXVzYXItZW4tcHJvZCE=';

// Clave de cifrado: 32 bytes en hex (64 caracteres) o base64.
env.CLAVE_CIFRADO_BUFFER = /^[0-9a-f]{64}$/i.test(env.SUPER_CLAVE_CIFRADO)
  ? Buffer.from(env.SUPER_CLAVE_CIFRADO, 'hex')
  : Buffer.from(env.SUPER_CLAVE_CIFRADO, 'base64');
if (env.CLAVE_CIFRADO_BUFFER.length !== 32) {
  console.error('SUPER_CLAVE_CIFRADO debe tener exactamente 32 bytes (64 caracteres hex o 44 en base64).');
  process.exit(1);
}
env.SUPER_IPS_LISTA = env.SUPER_IPS_PERMITIDAS.split(',').map((s) => s.trim()).filter(Boolean);

try {
  env.CATEGORIAS_COMPLEMENTARIAS = JSON.parse(env.CATEGORIAS_COMPLEMENTARIAS);
} catch {
  env.CATEGORIAS_COMPLEMENTARIAS = {};
}

env.CORS_LISTA = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
env.CLOUDINARY_CONFIGURADO = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
env.GA4_CONFIGURADO = Boolean(env.GA4_MEASUREMENT_ID && env.GA4_API_SECRET);

export default env;
