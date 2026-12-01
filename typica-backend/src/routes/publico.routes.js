import { Router } from 'express';
import * as c from '../controllers/publico.controller.js';
import { validar } from '../middlewares/validar.js';
import { limitePedidos, limiteEventos } from '../middlewares/limites.js';
import * as e from '../validators/esquemas.js';
import * as Config from '../services/ConfiguracionService.js';

const r = Router();

// Modo mantenimiento (lo activa el super admin): el sitio público responde 503, salvo /inicio y /horarios,
// que informan el mensaje para que el frontend muestre la pantalla de mantenimiento.
r.use(async (req, res, next) => {
  if (req.path === '/inicio' || req.path === '/horarios') return next();
  const c = await Config.obtener();
  if (!c.modo_mantenimiento) return next();
  res.status(503).json({ error: { codigo: 'MANTENIMIENTO', mensaje: c.mensaje_mantenimiento } });
});

r.get('/menu', c.menu);
r.get('/productos', validar({ query: e.busqueda }), c.buscar);
r.get('/productos/:id', validar({ params: e.params.id }), c.producto);
r.get('/productos/:id/sugerencias', validar({ params: e.params.id }), c.sugerencias);
r.get('/inicio', c.inicio);
r.get('/horarios', c.horarios);
r.post('/carrito/verificar', validar({ body: e.verificarCarrito }), c.verificarCarrito);
// Para pedidos los datos inválidos responden 422 (TRD 4, endpoints públicos).
r.post('/pedidos', limitePedidos, validar({ body: e.crearPedido }, { status: 422 }), c.crearPedido);
r.post('/eventos', limiteEventos, validar({ body: e.evento }, { status: 422 }), c.evento);

export default r;
