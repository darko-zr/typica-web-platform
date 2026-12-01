// Rutas del panel. Todas exigen sesión; cada una indica qué roles pueden usarla (TRD 2, secciones del panel).
import { Router } from 'express';
import multer from 'multer';
import * as c from '../controllers/admin.controller.js';
import { validar } from '../middlewares/validar.js';
import { requiereSesion, requiereRol, auditarPanel } from '../middlewares/auth.js';
import { limiteAsistente } from '../middlewares/limites.js';
import { IMAGEN_MAX_BYTES, CSV_MAX_BYTES } from '../config/constantes.js';
import * as e from '../validators/esquemas.js';

const r = Router();
const admin = requiereRol('admin');
const equipo = requiereRol('admin', 'personal');
const subirImagen = multer({ storage: multer.memoryStorage(), limits: { fileSize: IMAGEN_MAX_BYTES, files: 1 } }).single('imagen');
const subirCsv = multer({ storage: multer.memoryStorage(), limits: { fileSize: CSV_MAX_BYTES, files: 1 } }).single('archivo');

r.use(requiereSesion, auditarPanel);

// Dashboard
r.get('/dashboard', admin, validar({ query: e.dashboard }), c.dashboard);

// Menú (el personal puede ver productos y cambiar su disponibilidad)
r.get('/productos', equipo, validar({ query: e.listarProductos }), c.listarProductos);
r.post('/productos', admin, validar({ body: e.crearProducto }), c.crearProducto);
r.patch('/productos/:id', admin, validar({ params: e.params.id, body: e.editarProducto }), c.editarProducto);
r.patch('/productos/:id/disponibilidad', equipo, validar({ params: e.params.id, body: e.disponibilidad }), c.cambiarDisponibilidad);
r.post('/productos/:id/imagen', admin, validar({ params: e.params.id }), subirImagen, c.imagenProducto);

r.get('/categorias', equipo, c.listarCategorias);
r.post('/categorias', admin, validar({ body: e.crearCategoria }), c.crearCategoria);
r.patch('/categorias/:id', admin, validar({ params: e.params.id, body: e.editarCategoria }), c.editarCategoria);
r.delete('/categorias/:id', admin, validar({ params: e.params.id }), c.eliminarCategoria);

// Pedidos
r.get('/pedidos', equipo, validar({ query: e.listarPedidos }), c.listarPedidos);
r.get('/pedidos/:numero', equipo, validar({ params: e.params.numero }), c.obtenerPedido);
r.patch('/pedidos/:numero', equipo, validar({ params: e.params.numero, body: e.cambiarEstadoPedido }), c.cambiarEstadoPedido);

// Promociones y horarios
r.get('/promociones', admin, c.listarPromociones);
r.post('/promociones', admin, validar({ body: e.crearPromocion }), c.crearPromocion);
r.patch('/promociones/:id', admin, validar({ params: e.params.id, body: e.editarPromocion }), c.editarPromocion);
r.post('/promociones/:id/imagen', admin, validar({ params: e.params.id }), subirImagen, c.imagenPromocion);
r.delete('/promociones/:id', admin, validar({ params: e.params.id }), c.eliminarPromocion);
r.get('/horarios', admin, c.obtenerHorarios);
r.put('/horarios', admin, validar({ body: e.horarios }, { status: 422 }), c.guardarHorarios);

// Reportes e importación de caja
r.get('/reportes/:tipo', admin, validar({ params: e.params.tipoReporte, query: e.filtrosReporte }), c.reporte);
r.post('/importar/ventas', admin, subirCsv, c.importarVentas);

// Predicción, sugerencias y asistente
r.get('/predicciones', admin, validar({ query: e.consultarPrediccion }), c.consultarPrediccion);
r.post('/predicciones/entrenar', admin, c.entrenarPrediccion);
r.post('/recomendaciones/recalcular', admin, c.recalcularRecomendaciones);
r.post('/asistente', admin, limiteAsistente, validar({ body: e.asistente }), c.asistente);

// Usuarios del panel
r.get('/usuarios', admin, c.listarUsuarios);
r.post('/usuarios', admin, validar({ body: e.crearUsuario }), c.crearUsuario);
r.patch('/usuarios/:id', admin, validar({ params: e.params.id, body: e.editarUsuario }), c.editarUsuario);

export default r;
