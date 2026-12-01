// CategoriaService: gestión de categorías del menú (RF-13, RN-06).
import { Category, Product } from '../models/index.js';
import { conflicto, noEncontrado } from '../utils/errores.js';
import { slugificar } from '../utils/texto.js';

async function slugUnico(nombre, excluirId) {
  const base = slugificar(nombre) || 'categoria';
  let slug = base;
  let n = 2;
  while (await Category.exists({ slug, ...(excluirId ? { _id: { $ne: excluirId } } : {}) })) slug = `${base}-${n++}`;
  return slug;
}

export async function listar() {
  const [categorias, conteos] = await Promise.all([
    Category.find().sort({ orden: 1, nombre: 1 }),
    Product.aggregate([{ $match: { activo: true } }, { $group: { _id: '$categoria_id', n: { $sum: 1 } } }]),
  ]);
  const porId = new Map(conteos.map((c) => [String(c._id), c.n]));
  return categorias.map((c) => ({ ...c.toJSON(), productos: porId.get(String(c._id)) ?? 0 }));
}

export async function crear({ nombre, orden = 0, activa = true }) {
  const c = await Category.create({ nombre, orden, activa, slug: await slugUnico(nombre) });
  return c.toJSON();
}

export async function editar(id, datos) {
  const cambios = { ...datos };
  if (datos.nombre) cambios.slug = await slugUnico(datos.nombre, id);
  const c = await Category.findByIdAndUpdate(id, { $set: cambios }, { returnDocument: 'after', runValidators: true });
  if (!c) throw noEncontrado('La categoría no existe');
  return c.toJSON();
}

/** Una categoría con productos no se elimina; solo se desactiva (RN-06). */
export async function eliminar(id) {
  const c = await Category.findById(id);
  if (!c) throw noEncontrado('La categoría no existe');
  const productos = await Product.countDocuments({ categoria_id: id });
  if (productos > 0) {
    throw conflicto('CATEGORIA_CON_PRODUCTOS', 'La categoría tiene productos. Desactívala en lugar de eliminarla.', { productos });
  }
  await c.deleteOne();
}
