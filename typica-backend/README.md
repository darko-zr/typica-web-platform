# Typica · Backend (Core API)

Backend de la cafetería Typica según el **PRD v2.0** y el **TRD v2.0**: menú en línea, pedidos para recoger por WhatsApp,
panel de administración, **portal Super Admin** y puente hacia el servicio de IA (predicción, sugerencias y asistente).

**Stack:** Node.js 26 LTS · Express 5 · Mongoose 9 (MongoDB Atlas) · Zod · JWT · Cloudinary · Vitest.

| Área | Responsable | Relación con este repositorio |
|---|---|---|
| Backend | Fernando | Este repositorio |
| Frontend | Darko | Consume la API (ver «Conexión con el frontend») |
| Base de datos y ML | Gabriel Canasi | MongoDB Atlas (`MONGODB_URI`) y servicio de IA (`docs/CONTRATO_SERVICIO_IA.md`) |

---

## 1. Puesta en marcha

```bash
npm install
cp .env.example .env          # completa MONGODB_URI y el resto
npm run seed:demo             # opcional: menú de ejemplo y horario lun-sáb 08:00-20:00
npm run crear-admin -- --email encargado@typica.bo --nombre "Encargado"
npm run dev                   # http://localhost:4000
```

- Documentación interactiva de la API: **http://localhost:4000/api/docs** (OpenAPI en `docs/openapi.yaml`).
- Estado: `GET /health`.
- Al arrancar se crean las colecciones y los índices del TRD (sección 3). Es idempotente (`CREAR_INDICES=true`).
- MongoDB Atlas M0 ya incluye Replica Set, necesario para las transacciones de pedidos e importación de caja.

### Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor con recarga automática |
| `npm start` | Servidor en producción |
| `npm test` | Pruebas unitarias y de integración (levantan un MongoDB temporal) |
| `npm run seed:demo` | Inserta un menú de ejemplo si la base está vacía |
| `npm run crear-admin -- --email ... --nombre ... [--rol personal]` | Crea un usuario; la contraseña temporal se debe cambiar al entrar |
| `npm run restablecer-clave -- --email ...` | Restablece la contraseña (no hay recuperación por correo en esta versión) |
| `npm run crear-superadmin -- --email ... --nombre ...` | Crea un super admin (única forma de crearlos) |
| `npm run restablecer-2fa -- --email ...` | Restablece la verificación en dos pasos de un super admin que perdió su teléfono y sus códigos |

---

## 2. Conexión con el frontend (Darko)

- URL base: `VITE_API_URL=http://localhost:4000` en desarrollo. Agrega el dominio de Vercel a `CORS_ORIGINS` en el backend.
- Todas las peticiones con `credentials: 'include'` (Axios: `withCredentials: true`) para que viaje la cookie de sesión.
- Errores: siempre `{ error: { codigo, mensaje, detalles } }`. El `mensaje` está en español y se puede mostrar al usuario.
- Precios: números en Bs (`18.5`). Mostrar con 2 decimales y coma: `Bs 18,50`.
- Imágenes: el backend guarda el `public_id` de Cloudinary. URL: `https://res.cloudinary.com/<cloud>/image/upload/f_auto,q_auto,w_400/<public_id>`.

### Flujo de pedido (RF-06 a RF-09)

1. El carrito vive en `localStorage` con `{ producto_id, cantidad }`.
2. Al abrir el carrito: `POST /api/carrito/verificar` → precios vigentes, productos agotados, total y `horario.ventana_recojo` para el selector de hora.
3. Al abrir el formulario, generar una clave: `crypto.randomUUID()`.
4. `POST /api/pedidos` con la cabecera `Idempotency-Key: <clave>`:
   - `201` o `200`: mostrar la confirmación con `numero` y abrir `enlace_whatsapp`. Vaciar el carrito.
   - `409 PRODUCTO_NO_DISPONIBLE`: marcar los productos de `detalles.productos` y quitarlos del carrito.
   - `422`: mostrar `mensaje` (local cerrado, hora inválida con `detalles.ventana`, datos faltantes).
   - Si se reintenta, usar **la misma clave**.

### Sesión del panel

1. `POST /api/auth/login` → `{ usuario, access_token }` + cookie httpOnly `typica_refresh`.
2. Guardar `access_token` en memoria (no en localStorage) y enviarlo en `Authorization: Bearer <token>`.
3. Si una petición responde `401`, llamar `POST /api/auth/refresh` y repetirla; si también falla, volver al login.
4. Si `usuario.debe_cambiar_clave` es `true` (o llega `403 CAMBIO_CLAVE_REQUERIDO`), mostrar la pantalla `PATCH /api/auth/clave`.
5. Login fallido: `401` con `detalles.intentos_restantes`; al tercero `429 ACCESO_BLOQUEADO` con `detalles.minutos_restantes`.

### Roles

| Sección | superadmin | admin | personal |
|---|---|---|---|
| Portal Super Admin (`/superadmin`): usuarios, configuración del sitio, seguridad, auditoría | ✔ | ✘ | ✘ |
| Dashboard, Reportes, Predicción, Chat IA, Promociones y horarios, Usuarios | ✔ | ✔ | ✘ (403) |
| Pedidos (bandeja y estados) | ✔ | ✔ | ✔ |
| Menú: ver productos y cambiar disponibilidad | ✔ | ✔ | ✔ |
| Menú: crear y editar productos, categorías y fotos | ✔ | ✔ | ✘ |

El super admin entra solo por el portal (con verificación en dos pasos); su token también sirve en `/api/admin`.

### Datos del sitio que controla el super admin

`GET /api/inicio` incluye `sitio: { nombre_negocio, pedidos_habilitados, mensaje_pedidos_pausados, mantenimiento, mensaje_mantenimiento, aviso }`.
`POST /api/carrito/verificar` incluye `pedidos_habilitados`. El frontend debe:

- Mostrar `aviso` como franja informativa si no es `null`.
- Si `pedidos_habilitados` es `false`, deshabilitar el carrito y mostrar el mensaje (`POST /api/pedidos` responde `422 PEDIDOS_PAUSADOS`).
- Si `mantenimiento` es `true`, mostrar una pantalla de mantenimiento: el resto de rutas públicas responde `503 MANTENIMIENTO`.

---

## 3. Endpoints

Detalle completo en `/api/docs`. Resumen:

**Públicos:** `GET /api/menu` · `GET /api/productos?q=` · `GET /api/productos/:id` · `GET /api/productos/:id/sugerencias` ·
`GET /api/inicio` · `GET /api/horarios` · `POST /api/carrito/verificar` · `POST /api/pedidos` · `POST /api/eventos`

**Autenticación:** `POST /api/auth/login` · `POST /api/auth/refresh` · `POST /api/auth/logout` · `GET /api/auth/yo` · `PATCH /api/auth/clave`

**Panel (`/api/admin`):** `dashboard` · `productos` (+ `/:id`, `/:id/disponibilidad`, `/:id/imagen`) · `categorias` · `pedidos` (+ `/:numero`) ·
`promociones` (+ `/:id/imagen`) · `horarios` · `reportes/:tipo` (ventas, mas_vendidos, franjas, ticket_promedio, agotados, promocion; `?formato=csv`) ·
`importar/ventas` · `predicciones` · `predicciones/entrenar` · `recomendaciones/recalcular` · `asistente` · `usuarios`

---

## 4. Base de datos (Gabriel Canasi)

- Modelos en `src/models/index.js`, con los nombres de colección y campos del TRD (sección 3): `users`, `categories`, `products`,
  `promotions`, `business_hours`, `customers`, `orders`, `cash_sales`, `availability_log`, `forecasts`, `recommendations`, `events`, `counters`.
- Los precios se guardan como `Decimal128`; la API los devuelve como número.
- Solo se necesita la cadena `MONGODB_URI` del cluster. Usuario de la base con permiso `readWrite` sobre la base del entorno.
- Los respaldos diarios (mongodump) y la prueba de restauración son del área de base de datos (TRD 8).

### CSV de ventas de caja (RF-18)

Encabezado + filas, separador `,` o `;`:

```
fecha;franja;producto;cantidad;monto
2026-12-01;manana;Cappuccino;10;180
01/12/2026;tarde;Brownie;4;
```

`franja` puede ser `manana`, `mediodia` o `tarde`, o se puede enviar una columna `hora` (HH:mm). `monto` es opcional
(si falta se usa precio × cantidad). `producto` es el nombre exacto del menú (sin importar tildes ni mayúsculas) o su id.
Reimportar una fecha reemplaza sus filas. Las filas con error se informan sin detener la importación.

## 5. Servicio de IA (Gabriel Canasi)

El contrato está en **`docs/CONTRATO_SERVICIO_IA.md`**: `GET /health`, `POST /forecast`, `POST /recommendations`,
`POST /assistant/plan` y `POST /assistant/answer`. Variables: `AI_SERVICE_URL`, `AI_SERVICE_TOKEN`, `AI_TIMEOUT_MS`.

Si el servicio no está listo o no responde:

- El sitio, los pedidos y los reportes funcionan igual (RNF-09).
- El asistente y el entrenamiento a pedido responden `503`.
- El entrenamiento semanal guarda el **promedio de referencia** calculado por el backend.
- Las sugerencias usan el mismo cálculo de soporte y lift en el backend, o los más vendidos de la categoría complementaria.
- Cada función se apaga con `FEATURE_PREDICCION`, `FEATURE_RECOMENDACIONES` y `FEATURE_ASISTENTE`.

Tareas programadas (hora del negocio): domingo 23:00 entrenamiento, domingo 23:30 sugerencias.

---

## 6. Portal Super Admin

Segunda página para administrar todo Typica, en **`/superadmin/`** (servida por este backend). La guía completa está en **`docs/SUPER_ADMIN.md`**.

- Verificación en dos pasos obligatoria (QR con Google Authenticator, Microsoft Authenticator o Authy) y 10 códigos de recuperación.
- Las acciones críticas piden el código actual de la app (cabecera `X-Codigo-2FA`).
- Bloqueo de 30 minutos tras 3 fallos, sesión máxima de 8 horas y cierre por inactividad a los 15 minutos.
- Auditoría encadenada con hashes: detecta si alguien modifica o borra registros en la base de datos.
- Lista blanca de IPs opcional (`SUPER_IPS_PERMITIDAS`).
- La página actual es un **modelo base**: se rediseñará con los wireframes sin cambiar la API.

## 7. Estructura

```
src/
  config/        env (validación con Zod), db, constantes del negocio
  models/        modelos de Mongoose (TRD 3)
  services/      lógica de negocio: SuperAuthService, SuperAdminService, AuditoriaService, ConfiguracionService, AuthService, MenuService, ProductoService, CategoriaService, HorarioService,
                 PedidoService, WhatsAppService, PromocionService, ImagenService, ReporteService,
                 ImportacionService, EventoService, PrediccionService, RecomendacionService, AsistenteService,
                 UsuarioService, aiClient
  controllers/   adaptan HTTP ↔ servicios
  routes/        rutas públicas, de autenticación y del panel
  middlewares/   sesión y roles, validación, límites, saneamiento, errores
  validators/    esquemas Zod de entrada
  jobs/          tareas programadas
  scripts/       crear usuario, restablecer clave, datos de demostración
public/superadmin/  página base del portal Super Admin (HTML, CSS y JS sin dependencias)
docs/            openapi.yaml, contrato del servicio de IA y guía del Super Admin
tests/           unitarias e integración (CP-01 a CP-05 del PRD)
```

## 8. Seguridad (TRD 5)

Helmet, CORS con lista blanca, límites de peticiones por IP, validación Zod en todas las rutas, saneamiento de claves `$`,
contraseñas con bcrypt (costo 12), access token de 15 min + refresh de 7 días en cookie httpOnly con rotación y detección de reutilización,
bloqueo de 15 min tras 3 intentos fallidos, logs sin teléfonos ni tokens, y el servicio de IA sin acceso a datos personales.

## 9. Despliegue

`render.yaml` define el servicio en Render (Free Web Service) con `healthCheckPath: /health`.
En producción son obligatorios `MONGODB_URI`, `JWT_SECRET` (≥ 32 caracteres) y, con el portal habilitado,
`SUPER_JWT_SECRET` (≥ 32 caracteres y distinto de `JWT_SECRET`) y `SUPER_CLAVE_CIFRADO` (32 bytes). Configurar `CORS_ORIGINS` con el dominio de Vercel.
