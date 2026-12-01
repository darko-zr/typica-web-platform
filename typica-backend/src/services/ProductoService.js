// ProductoService: gestión de productos, disponibilidad (RF-02, RF-13) y verificación del carrito (RF-07).
import mongoose from 'mongoose';
import { Product, Category, AvailabilityLog } from '../models/index.js';
import { noEncontrado, reglaNegocio } from '../utils/errores.js';
import { aCentavos, precioADecimal, aNumero } from '../utils/dinero.js';
import { localAUtc, sumarDias } from '../utils/tiempo.js';
import * as ImagenService from './ImagenService.js';
import { regexSinTildes } from '../utils/texto.js';

function prepararDatos(datos) {
  const d = { ...datos };
  if (d.precio !== undefined) d.precio = precioADecimal(d.precio);
  if (d.destacado !== undefined) {
    d.destacado = d.destacado
      ? { desde: localAUtc(d.destacado.desde, '00:00'), hasta: localAUtc(sumarDias(d.destacado.hasta, 1), '00:00'), orden: d.destacado.orden ?? 0 }
      : null;
  }
  return d;
}

async function asegurarCategoria(categoriaId) {
  if (!categoriaId) return;
  const existe = await Category.exists({ _id: categoriaId });
  if (!existe) throw reglaNegocio('CATEGORIA_INEXISTENTE', 'La categoría indicada no existe');
}

export async function listarAdmin({ categoria, q, incluir_inactivos } = {}) {
  const filtro = {};
  if (!incluir_inactivos) filtro.activo = true;
  if (categoria) filtro.categoria_id = categoria;
  if (q) filtro.nombre = regexSinTildes(q);
  const productos = await Product.find(filtro).sort({ nombre: 1 });
  return productos.map((p) => p.toJSON());
}

export async function crear(datos) {
  await asegurarCategoria(datos.categoria_id);
  const p = await Product.create(prepararDatos(datos));
  return p.toJSON();
}

export async function editar(id, datos) {
  await asegurarCategoria(datos.categoria_id);
  const p = await Product.findByIdAndUpdate(id, { $set: prepararDatos(datos) }, { returnDocument: 'after', runValidators: true });
  if (!p) throw noEncontrado('El producto no existe');
  return p.toJSON();
}

/** Marca disponible o agotado y abre o cierra el registro en availability_log (RF-02). */
export async function cambiarDisponibilidad(id, disponible, usuarioId, ahora = new Date()) {
  const p = await Product.findById(id);
  if (!p) throw noEncontrado('El producto no existe');
  if (p.disponible === disponible) return p.toJSON();

  p.disponible = disponible;
  await p.save();
  if (!disponible) {
    await AvailabilityLog.create({ producto_id: p._id, agotado_desde: ahora, usuario_id: usuarioId ?? null });
  } else {
    await AvailabilityLog.updateMany({ producto_id: p._id, agotado_hasta: null }, { $set: { agotado_hasta: ahora } });
  }
  return p.toJSON();
}

export async function cambiarImagen(id, archivo) {
  const p = await Product.findById(id);
  if (!p) throw noEncontrado('El producto no existe');
  const nuevo = await ImagenService.subir(archivo, 'productos');
  const anterior = p.imagen;
  p.imagen = nuevo;
  await p.save();
  if (anterior) await ImagenService.eliminar(anterior);
  return p.toJSON();
}

/**
 * Verifica disponibilidad y precios vigentes de los items del carrito (RF-07).
 * items: [{ producto_id, cantidad }]. El precio siempre sale de la base de datos.
 */
export async function verificarItems(items) {
  const agrupados = agruparItems(items);
  const ids = [...agrupados.keys()].filter((id) => mongoose.isValidObjectId(id));
  const productos = await Product.find({ _id: { $in: ids } }).lean();
  const porId = new Map(productos.map((p) => [String(p._id), p]));

  let totalCentavos = 0;
  const resultado = [...agrupados.entries()].map(([id, cantidad]) => {
    const p = porId.get(id);
    if (!p || !p.activo) return { producto_id: id, existe: false, disponible: false, cantidad };
    const precio = aCentavos(p.precio);
    const subtotal = precio * cantidad;
    if (p.disponible) totalCentavos += subtotal;
    return {
      producto_id: id,
      existe: true,
      nombre: p.nombre,
      imagen: p.imagen,
      disponible: p.disponible,
      cantidad,
      precio: aNumero(precio),
      subtotal: aNumero(subtotal),
    };
  });
  return { items: resultado, total: aNumero(totalCentavos), todos_disponibles: resultado.every((i) => i.disponible) };
}

/** Suma las cantidades de un mismo producto repetido en el carrito. */
export function agruparItems(items) {
  const m = new Map();
  for (const i of items) m.set(String(i.producto_id), (m.get(String(i.producto_id)) ?? 0) + i.cantidad);
  return m;
}
