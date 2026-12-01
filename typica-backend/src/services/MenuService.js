// MenuService: menú público por categorías y búsqueda (RF-01, RF-03).
import { Category, Product } from '../models/index.js';
import { regexSinTildes } from '../utils/texto.js';

const CAMPOS_PUBLICOS = 'nombre descripcion categoria_id precio imagen disponible de_temporada destacado';

export async function obtenerMenu() {
  const [categorias, productos] = await Promise.all([
    Category.find({ activa: true }).sort({ orden: 1, nombre: 1 }),
    Product.find({ activo: true }).select(CAMPOS_PUBLICOS).sort({ nombre: 1 }),
  ]);
  const porCategoria = new Map();
  for (const p of productos) {
    const k = String(p.categoria_id);
    if (!porCategoria.has(k)) porCategoria.set(k, []);
    porCategoria.get(k).push(p.toJSON());
  }
  return categorias.map((c) => ({ ...c.toJSON(), productos: porCategoria.get(String(c._id)) ?? [] })).filter((c) => c.productos.length > 0);
}

export async function buscar(texto) {
  const regex = regexSinTildes(texto);
  const categoriasActivas = await Category.find({ activa: true }).distinct('_id');
  const productos = await Product.find({
    activo: true,
    categoria_id: { $in: categoriasActivas },
    $or: [{ nombre: regex }, { descripcion: regex }],
  })
    .select(CAMPOS_PUBLICOS)
    .sort({ nombre: 1 })
    .limit(50);
  return productos.map((p) => p.toJSON());
}

export async function obtenerProducto(id) {
  const p = await Product.findOne({ _id: id, activo: true }).select(CAMPOS_PUBLICOS);
  return p ? p.toJSON() : null;
}

export async function destacados(ahora = new Date()) {
  const productos = await Product.find({
    activo: true,
    'destacado.desde': { $lte: ahora },
    'destacado.hasta': { $gte: ahora },
  })
    .select(CAMPOS_PUBLICOS)
    .sort({ 'destacado.orden': 1 })
    .limit(12);
  return productos.map((p) => p.toJSON());
}
