// Gestión de cuentas del panel (administrador y personal).
import { User } from '../models/index.js';
import { conflicto, noEncontrado, reglaNegocio } from '../utils/errores.js';
import { hashearClave } from './AuthService.js';

// El panel normal no ve ni modifica cuentas superadmin.
export async function listar() {
  return (await User.find({ rol: { $ne: 'superadmin' } }).sort({ rol: 1, nombre: 1 })).map((u) => u.toJSON());
}

export async function crear({ nombre, email, rol, clave_temporal }) {
  const correo = email.toLowerCase();
  if (await User.exists({ email: correo })) throw conflicto('EMAIL_EN_USO', 'Ya existe un usuario con ese correo');
  const u = await User.create({ nombre, email: correo, rol, password_hash: await hashearClave(clave_temporal), debe_cambiar_clave: true });
  return u.toJSON();
}

export async function editar(id, datos, actorId) {
  if (String(id) === String(actorId) && (datos.activo === false || (datos.rol && datos.rol !== 'admin'))) {
    throw reglaNegocio('AUTO_MODIFICACION', 'No puedes desactivarte ni quitarte el rol de administrador a ti mismo');
  }
  const objetivo = await User.findById(id).select('rol').lean();
  if (!objetivo) throw noEncontrado('El usuario no existe');
  if (objetivo.rol === 'superadmin') throw noEncontrado('El usuario no existe');
  const cambios = { ...datos };
  if (datos.activo === false) cambios.sesiones = [];
  const u = await User.findByIdAndUpdate(id, { $set: cambios }, { returnDocument: 'after', runValidators: true });
  if (!u) throw noEncontrado('El usuario no existe');
  return u.toJSON();
}
