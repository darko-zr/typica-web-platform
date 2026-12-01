# Portal Super Admin

Segunda página de Typica para quien administra **todo** el sistema (normalmente el dueño). Está separada del panel
de administración y tiene seguridad reforzada.

- Página: **`/superadmin/`**, servida por el mismo backend. Es un **modelo base** funcional; el diseño final se hará con los wireframes.
- API: **`/api/super`**. Documentada en `/api/docs` (sección "Super Admin").

## 1. Qué puede hacer el super admin

| Sección | Funciones |
|---|---|
| Resumen | Estado de la base de datos y del servicio de IA, pedidos del día, agotados, sesiones activas, accesos fallidos de las últimas 24 h, cuentas bloqueadas, últimos accesos de super admin y botón de emergencia para cerrar todas las sesiones. |
| Usuarios | Ver todos los usuarios (super admin, administradores y personal). Crear administradores y personal, cambiar rol, activar o desactivar, desbloquear, restablecer contraseña y cerrar sesiones. |
| Configuración del sitio | Nombre del negocio, número de WhatsApp, pausar los pedidos en línea, modo mantenimiento, aviso en el sitio y encender o apagar la predicción, las sugerencias y el chat IA. |
| Auditoría | Historial de todas las acciones (accesos, cambios del panel y del super admin) con filtros, exportación a CSV y verificación de integridad. |
| Mi cuenta | Cambiar contraseña y generar códigos de recuperación nuevos. |

Además, el token del super admin sirve en todas las rutas del panel (`/api/admin`): puede hacer todo lo que hace un administrador.

## 2. Capas de seguridad

| Medida | Detalle |
|---|---|
| Cuentas solo por consola | No existe ninguna ruta para crear super admins. Se crean con `npm run crear-superadmin` en el servidor. El panel normal no puede ver, editar ni desactivar cuentas super admin, y el super admin tampoco puede modificarlas desde el portal. |
| Login separado | El super admin **no** puede entrar por `/api/auth/login` del panel; solo por el portal. |
| Verificación en dos pasos obligatoria | TOTP (RFC 6238), compatible con Google Authenticator, Microsoft Authenticator y Authy. Se activa en el primer acceso escaneando un QR. Sin 2FA no hay sesión. |
| Secreto 2FA cifrado | Guardado con AES-256-GCM usando `SUPER_CLAVE_CIFRADO`. Un volcado de la base de datos no sirve para generar códigos. |
| Códigos sin reutilización | Cada código de 6 dígitos sirve una sola vez (se guarda el último paso usado). |
| Códigos de recuperación | 10 códigos de un solo uso, guardados como hash SHA-256. Se muestran una sola vez. |
| Confirmación en acciones críticas | Crear o editar usuarios, restablecer contraseñas, cambiar la configuración, cambiar la propia contraseña, regenerar códigos y cerrar todas las sesiones exigen el código actual en la cabecera `X-Codigo-2FA`. |
| Bloqueo estricto | 3 fallos (contraseña o código) bloquean la cuenta 30 minutos y cierran todas sus sesiones. |
| Tokens propios | Firmados con `SUPER_JWT_SECRET` (distinto del panel) y audiencia `typica-super`. Access de 10 minutos. |
| Sesión con duración máxima | 8 horas desde el inicio de sesión, aunque se renueve. La página cierra la sesión tras 15 minutos sin actividad. |
| Refresh seguro | Cookie `typica_super_refresh` httpOnly, Secure (producción), **SameSite=Strict** y limitada a `/api/super/auth`. Rotación en cada uso; si se reutiliza un refresh viejo se cierran todas las sesiones. |
| Mismo origen | La página y la API están en el mismo dominio. Peticiones con otro `Origin` responden 403. |
| Lista blanca de IPs (opcional) | `SUPER_IPS_PERMITIDAS`. Desde otra IP, el portal y la página responden 404 como si no existieran. |
| Página endurecida | CSP estricta (solo recursos propios, sin scripts en línea), `frame-ancestors 'none'` (no se puede incrustar), sin caché, `noindex`. El token vive solo en memoria y todo el texto se inserta sin `innerHTML`. |
| Límites de peticiones | 10 intentos de acceso cada 15 minutos por IP; 120 peticiones por minuto con sesión. |
| Auditoría encadenada | Cada registro guarda el hash SHA-256 del anterior. Si alguien modifica o borra un registro directamente en MongoDB, "Verificar integridad" lo detecta e indica cuál. Nunca se guardan contraseñas, códigos ni tokens. |
| Mensajes genéricos | El login no revela si un correo existe. |

## 3. Puesta en marcha

1. Genera las claves y ponlas en `.env` (o en Render):
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"   # SUPER_JWT_SECRET
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"      # SUPER_CLAVE_CIFRADO
   ```
2. Crea la cuenta en el servidor:
   ```bash
   npm run crear-superadmin -- --email dueno@typica.bo --nombre "Dueño"
   ```
3. Entra a `https://<dominio-del-backend>/superadmin/`, escanea el QR, guarda los códigos de recuperación y cambia la contraseña temporal
   (mínimo 12 caracteres con mayúsculas, minúsculas y números).

### Si el super admin pierde el teléfono

- Puede entrar con un **código de recuperación** y luego generar códigos nuevos.
- Si también perdió los códigos: `npm run restablecer-2fa -- --email dueno@typica.bo` en el servidor. En el siguiente acceso escaneará un QR nuevo.

## 4. Flujo de acceso (para el frontend definitivo)

```
POST /api/super/auth/login        { email, clave }
  → { paso: "enrolar", token_temporal, qr, secreto }   primera vez
  → { paso: "2fa", token_temporal }                      siguientes veces

POST /api/super/auth/2fa/activar  { token_temporal, codigo }
  → { usuario, access_token, sesion_expira, codigos_recuperacion[10] } + cookie

POST /api/super/auth/2fa          { token_temporal, codigo }  o  { token_temporal, codigo_recuperacion }
  → { usuario, access_token, sesion_expira } + cookie

POST /api/super/auth/refresh      (cookie)  → nuevo access_token
POST /api/super/auth/logout       (cookie)
```

Acciones críticas: agregar la cabecera `X-Codigo-2FA: 123456`. Errores: `403 CODIGO_2FA_REQUERIDO`, `403 CODIGO_2FA_INVALIDO`,
`403/401 CODIGO_YA_USADO` (esperar el siguiente código, cambia cada 30 s).

## 5. Lo que se ajustará con los wireframes

La página actual (`public/superadmin/`) es un modelo base: estructura, navegación y todas las llamadas a la API ya funcionan.
Cuando lleguen los wireframes se reemplazarán `index.html` y `estilos.css` (y se ajustará `app.js` a la nueva disposición),
sin cambiar la API ni las reglas de seguridad.
