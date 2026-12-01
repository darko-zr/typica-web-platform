// Crea un usuario del panel.
// Uso: npm run crear-admin -- --email encargado@typica.bo --nombre "Encargado" [--rol admin|personal]
// La contraseña se lee de la variable CLAVE_INICIAL o se genera una temporal; al entrar se obliga a cambiarla.
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';
import { conectarBD, desconectarBD } from '../config/db.js';
import { User } from '../models/index.js';
import { hashearClave } from '../services/AuthService.js';

const { values } = parseArgs({ options: { email: { type: 'string' }, nombre: { type: 'string' }, rol: { type: 'string', default: 'admin' } } });

if (!values.email || !values.nombre || !['admin', 'personal'].includes(values.rol)) {
  console.error('Uso: npm run crear-admin -- --email correo@typica.bo --nombre "Nombre" [--rol admin|personal]');
  process.exit(1);
}

await conectarBD();
try {
  const email = values.email.toLowerCase();
  if (await User.exists({ email })) {
    console.error(`Ya existe un usuario con el correo ${email}`);
    process.exitCode = 1;
  } else {
    const clave = process.env.CLAVE_INICIAL || crypto.randomBytes(9).toString('base64url');
    await User.create({ nombre: values.nombre, email, rol: values.rol, password_hash: await hashearClave(clave), debe_cambiar_clave: true });
    console.log(`Usuario creado: ${email} (${values.rol})`);
    if (!process.env.CLAVE_INICIAL) console.log(`Contraseña temporal: ${clave}  (se pedirá cambiarla al iniciar sesión)`);
  }
} finally {
  await desconectarBD();
}
