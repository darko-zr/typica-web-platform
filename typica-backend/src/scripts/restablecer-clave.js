// Restablece la contraseña de un usuario (TRD 5: no hay recuperación por correo en esta versión).
// Uso: npm run restablecer-clave -- --email encargado@typica.bo
// Fija una contraseña temporal, desbloquea la cuenta, cierra sus sesiones y obliga a cambiarla al entrar.
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';
import { conectarBD, desconectarBD } from '../config/db.js';
import { User } from '../models/index.js';
import { hashearClave } from '../services/AuthService.js';

const { values } = parseArgs({ options: { email: { type: 'string' } } });
if (!values.email) {
  console.error('Uso: npm run restablecer-clave -- --email correo@typica.bo');
  process.exit(1);
}

await conectarBD();
try {
  const clave = crypto.randomBytes(9).toString('base64url');
  const r = await User.updateOne(
    { email: values.email.toLowerCase() },
    { $set: { password_hash: await hashearClave(clave), debe_cambiar_clave: true, intentos_fallidos: 0, bloqueado_hasta: null, sesiones: [] } }
  );
  if (!r.matchedCount) {
    console.error('No existe un usuario con ese correo');
    process.exitCode = 1;
  } else {
    console.log(`Contraseña temporal para ${values.email}: ${clave}`);
  }
} finally {
  await desconectarBD();
}
