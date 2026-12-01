// PromocionService: promoción vigente (RF-10) y su gestión sin solapamientos (RF-15, RN-08).
import { Promotion, Product } from '../models/index.js';
import { conflicto, noEncontrado, reglaNegocio } from '../utils/errores.js';
import { localAUtc, sumarDias } from '../utils/tiempo.js';
import * as ImagenService from './ImagenService.js';

// La promoción está vigente desde las 00:00 de "desde" hasta las 23:59 de "hasta" (hora del negocio).
function rango(desde, hasta) {
  return { desde: localAUtc(desde, '00:00'), hasta: new Date(localAUtc(sumarDias(hasta, 1), '00:00').getTime() - 1) };
}

async function verificarSolapamiento(desde, hasta, excluirId) {
  const otra = await Promotion.findOne({
    ...(excluirId ? { _id: { $ne: excluirId } } : {}),
    desde: { $lte: hasta },
    hasta: { $gte: desde },
  }).lean();
  if (otra) throw conflicto('PROMOCION_SOLAPADA', `Las fechas se cruzan con la promoción "${otra.titulo}"`, { promocion_id: String(otra._id) });
}

async function verificarProductos(ids = []) {
  if (!ids.length) return;
  const n = await Product.countDocuments({ _id: { $in: ids } });
  if (n !== new Set(ids.map(String)).size) throw reglaNegocio('PRODUCTO_INEXISTENTE', 'Alguno de los productos de la promoción no existe');
}

export async function obtenerVigente(ahora = new Date()) {
  const p = await Promotion.findOne({ desde: { $lte: ahora }, hasta: { $gte: ahora } }).sort({ desde: -1 });
  return p ? p.toJSON() : null;
}

export async function listar() {
  return (await Promotion.find().sort({ desde: -1 })).map((p) => p.toJSON());
}

export async function crear(datos) {
  const r = rango(datos.desde, datos.hasta);
  if (r.desde > r.hasta) throw reglaNegocio('FECHAS_INVALIDAS', 'La fecha de inicio debe ser anterior o igual a la de fin');
  await verificarProductos(datos.producto_ids);
  await verificarSolapamiento(r.desde, r.hasta);
  return (await Promotion.create({ ...datos, ...r })).toJSON();
}

export async function editar(id, datos) {
  const actual = await Promotion.findById(id);
  if (!actual) throw noEncontrado('La promoción no existe');
  const cambios = { ...datos };
  delete cambios.desde;
  delete cambios.hasta;
  if (datos.desde || datos.hasta) {
    const desde = datos.desde ?? null;
    const hasta = datos.hasta ?? null;
    const r = {
      desde: desde ? rango(desde, desde).desde : actual.desde,
      hasta: hasta ? rango(hasta, hasta).hasta : actual.hasta,
    };
    if (r.desde > r.hasta) throw reglaNegocio('FECHAS_INVALIDAS', 'La fecha de inicio debe ser anterior o igual a la de fin');
    await verificarSolapamiento(r.desde, r.hasta, id);
    Object.assign(cambios, r);
  }
  if (datos.producto_ids) await verificarProductos(datos.producto_ids);
  Object.assign(actual, cambios);
  await actual.save();
  return actual.toJSON();
}

export async function cambiarImagen(id, archivo) {
  const p = await Promotion.findById(id);
  if (!p) throw noEncontrado('La promoción no existe');
  const nuevo = await ImagenService.subir(archivo, 'promociones');
  const anterior = p.imagen;
  p.imagen = nuevo;
  await p.save();
  if (anterior) await ImagenService.eliminar(anterior);
  return p.toJSON();
}

export async function eliminar(id) {
  const p = await Promotion.findByIdAndDelete(id);
  if (!p) throw noEncontrado('La promoción no existe');
  if (p.imagen) await ImagenService.eliminar(p.imagen);
}
