// Crea una cuenta de super admin. Es la ÚNICA forma de crear super admins (no hay ruta en la API).
// Uso: npm run crear-superadmin -- --email dueno@typica.bo --nombre "Dueño"
// La contraseña se lee de CLAVE_INICIAL o se genera. En el primer acceso a /superadmin se obliga a
// activar la verificación en dos pasos (QR) y a cambiar la contraseña.
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';
import { conectarBD, desconectarBD } from '../config/db.js';
import { User } from '../models/index.js';
import { hashearClave } from '../services/AuthService.js';
import * as Auditoria from '../services/AuditoriaService.js';

const { values } = parseArgs({ options: { email: { type: 'string' }, nombre: { type: 'string' } } });
if (!values.email || !values.nombre) {
  console.error('Uso: npm run crear-superadmin -- --email correo@typica.bo --nombre "Nombre"');
  process.exit(1);
}
const clave = process.env.CLAVE_INICIAL || `${crypto.randomBytes(12).toString('base64url')}Aa1`;
if (clave.length < 12) {
  console.error('CLAVE_INICIAL debe tener al menos 12 caracteres.');
  process.exit(1);
}

await conectarBD();
try {
  const email = values.email.toLowerCase();
  if (await User.exists({ email })) {
    console.error(`Ya existe un usuario con el correo ${email}`);
    process.exitCode = 1;
  } else {
    const u = await User.create({ nombre: values.nombre, email, rol: 'superadmin', password_hash: await hashearClave(clave), debe_cambiar_clave: true });
    await Auditoria.registrar({ accion: 'consola.superadmin.creado', recurso: 'usuario', recurso_id: u._id, detalles: { email }, ip: 'consola' });
    console.log(`Super admin creado: ${email}`);
    if (!process.env.CLAVE_INICIAL) console.log(`Contraseña temporal: ${clave}`);
    console.log('Entra a /superadmin para activar la verificación en dos pasos y cambiar la contraseña.');
  }
} finally {
  await desconectarBD();
}
