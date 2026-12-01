// Restablece la verificación en dos pasos de un super admin que perdió su teléfono y sus códigos de recuperación.
// Uso: npm run restablecer-2fa -- --email dueno@typica.bo
// Se cierran todas sus sesiones; en el siguiente acceso deberá escanear un QR nuevo.
import { parseArgs } from 'node:util';
import { conectarBD, desconectarBD } from '../config/db.js';
import { User } from '../models/index.js';
import * as Auditoria from '../services/AuditoriaService.js';

const { values } = parseArgs({ options: { email: { type: 'string' } } });
if (!values.email) {
  console.error('Uso: npm run restablecer-2fa -- --email correo@typica.bo');
  process.exit(1);
}

await conectarBD();
try {
  const u = await User.findOneAndUpdate(
    { email: values.email.toLowerCase(), rol: 'superadmin' },
    { $set: { totp: { secreto_cifrado: null, activo: false, ultimo_paso: -1, pendiente_cifrado: null }, codigos_recuperacion: [], sesiones: [], intentos_fallidos: 0, bloqueado_hasta: null } }
  );
  if (!u) {
    console.error('No existe un super admin con ese correo');
    process.exitCode = 1;
  } else {
    await Auditoria.registrar({ accion: 'consola.2fa.restablecido', recurso: 'usuario', recurso_id: u._id, detalles: { email: u.email }, ip: 'consola' });
    console.log(`Verificación en dos pasos restablecida para ${u.email}.`);
  }
} finally {
  await desconectarBD();
}
