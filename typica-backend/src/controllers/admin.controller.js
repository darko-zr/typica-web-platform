// Controladores del panel de administración (TRD 4, endpoints del panel).
import * as ProductoService from '../services/ProductoService.js';
import * as CategoriaService from '../services/CategoriaService.js';
import * as PedidoService from '../services/PedidoService.js';
import * as PromocionService from '../services/PromocionService.js';
import * as HorarioService from '../services/HorarioService.js';
import * as ReporteService from '../services/ReporteService.js';
import * as ImportacionService from '../services/ImportacionService.js';
import * as PrediccionService from '../services/PrediccionService.js';
import * as RecomendacionService from '../services/RecomendacionService.js';
import * as AsistenteService from '../services/AsistenteService.js';
import * as UsuarioService from '../services/UsuarioService.js';
import { AppError } from '../utils/errores.js';
import { hoyLocal, sumarDias } from '../utils/tiempo.js';

// ---------------------------------------------------------------- dashboard
export async function dashboard(req, res) {
  res.json(await ReporteService.resumenKpi(req.datos.query));
}

// ---------------------------------------------------------------- menú
export async function listarProductos(req, res) {
  res.json({ productos: await ProductoService.listarAdmin(req.datos.query) });
}
export async function crearProducto(req, res) {
  res.status(201).json(await ProductoService.crear(req.datos.body));
}
export async function editarProducto(req, res) {
  res.json(await ProductoService.editar(req.datos.params.id, req.datos.body));
}
export async function cambiarDisponibilidad(req, res) {
  res.json(await ProductoService.cambiarDisponibilidad(req.datos.params.id, req.datos.body.disponible, req.usuario.id));
}
export async function imagenProducto(req, res) {
  res.json(await ProductoService.cambiarImagen(req.datos.params.id, req.file));
}

export async function listarCategorias(_req, res) {
  res.json({ categorias: await CategoriaService.listar() });
}
export async function crearCategoria(req, res) {
  res.status(201).json(await CategoriaService.crear(req.datos.body));
}
export async function editarCategoria(req, res) {
  res.json(await CategoriaService.editar(req.datos.params.id, req.datos.body));
}
export async function eliminarCategoria(req, res) {
  await CategoriaService.eliminar(req.datos.params.id);
  res.status(204).end();
}

// ---------------------------------------------------------------- pedidos
export async function listarPedidos(req, res) {
  res.json({ pedidos: await PedidoService.listar(req.datos.query) });
}
export async function obtenerPedido(req, res) {
  res.json(await PedidoService.obtener(req.datos.params.numero));
}
export async function cambiarEstadoPedido(req, res) {
  res.json(await PedidoService.cambiarEstado(req.datos.params.numero, req.datos.body.estado, req.usuario.id));
}

// ---------------------------------------------------------------- promociones y horarios
export async function listarPromociones(_req, res) {
  res.json({ promociones: await PromocionService.listar() });
}
export async function crearPromocion(req, res) {
  res.status(201).json(await PromocionService.crear(req.datos.body));
}
export async function editarPromocion(req, res) {
  res.json(await PromocionService.editar(req.datos.params.id, req.datos.body));
}
export async function imagenPromocion(req, res) {
  res.json(await PromocionService.cambiarImagen(req.datos.params.id, req.file));
}
export async function eliminarPromocion(req, res) {
  await PromocionService.eliminar(req.datos.params.id);
  res.status(204).end();
}
export async function obtenerHorarios(_req, res) {
  res.json(await HorarioService.obtenerHorarios());
}
export async function guardarHorarios(req, res) {
  res.json(await HorarioService.guardar(req.datos.body));
}

// ---------------------------------------------------------------- reportes
export async function reporte(req, res) {
  const { tipo } = req.datos.params;
  const { formato, ...filtros } = req.datos.query;
  const hoy = hoyLocal();
  filtros.hasta = filtros.hasta ?? hoy;
  filtros.desde = filtros.desde ?? sumarDias(filtros.hasta, -29);
  const resultado = await ReporteService.generar(tipo, filtros);
  if (formato === 'csv') {
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    res.setHeader('content-disposition', `attachment; filename="typica_${tipo}_${filtros.desde}_${filtros.hasta}.csv"`);
    return res.send(ReporteService.aCsv(tipo, resultado));
  }
  res.json(resultado);
}

export async function importarVentas(req, res) {
  if (!req.file?.buffer) throw new AppError(400, 'ARCHIVO_REQUERIDO', 'Envía el CSV en el campo "archivo"');
  const texto = req.file.buffer.toString('utf8');
  const resultado = await ImportacionService.importarVentas(texto, { archivo: req.file.originalname, usuarioId: req.usuario.id });
  res.status(resultado.insertadas ? 200 : 422).json(resultado);
}

// ---------------------------------------------------------------- IA
export async function consultarPrediccion(req, res) {
  res.json(await PrediccionService.consultar(req.datos.query));
}
export async function entrenarPrediccion(_req, res) {
  res.status(202).json(await PrediccionService.lanzarEntrenamiento());
}
export async function recalcularRecomendaciones(_req, res) {
  res.json(await RecomendacionService.recalcular());
}
export async function asistente(req, res) {
  res.json(await AsistenteService.responder(req.datos.body.mensaje));
}

// ---------------------------------------------------------------- usuarios
export async function listarUsuarios(_req, res) {
  res.json({ usuarios: await UsuarioService.listar() });
}
export async function crearUsuario(req, res) {
  res.status(201).json(await UsuarioService.crear(req.datos.body));
}
export async function editarUsuario(req, res) {
  res.json(await UsuarioService.editar(req.datos.params.id, req.datos.body, req.usuario.id));
}
