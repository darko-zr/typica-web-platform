// Controladores de las rutas públicas (TRD 4, endpoints públicos).
import * as MenuService from '../services/MenuService.js';
import * as ProductoService from '../services/ProductoService.js';
import * as PromocionService from '../services/PromocionService.js';
import * as HorarioService from '../services/HorarioService.js';
import * as PedidoService from '../services/PedidoService.js';
import * as EventoService from '../services/EventoService.js';
import * as RecomendacionService from '../services/RecomendacionService.js';
import { noEncontrado } from '../utils/errores.js';
import * as Config from '../services/ConfiguracionService.js';

export async function menu(_req, res) {
  res.json({ categorias: await MenuService.obtenerMenu() });
}

export async function buscar(req, res) {
  res.json({ productos: await MenuService.buscar(req.datos.query.q) });
}

export async function producto(req, res) {
  const p = await MenuService.obtenerProducto(req.datos.params.id);
  if (!p) throw noEncontrado('El producto no existe');
  res.json(p);
}

export async function sugerencias(req, res) {
  res.json({ productos: await RecomendacionService.sugerir(req.datos.params.id) });
}

export async function inicio(_req, res) {
  const sitio = await Config.publica();
  if (sitio.mantenimiento) return res.json({ sitio, promocion: null, destacados: [], estado: null });
  const [promocion, destacados, estado] = await Promise.all([PromocionService.obtenerVigente(), MenuService.destacados(), HorarioService.estado()]);
  res.json({ sitio, promocion, destacados, estado });
}

export async function horarios(_req, res) {
  const [horario, estado] = await Promise.all([HorarioService.obtenerHorarios(), HorarioService.estado()]);
  res.json({ ...horario, estado });
}

export async function verificarCarrito(req, res) {
  const [carrito, estado, sitio] = await Promise.all([ProductoService.verificarItems(req.datos.body.items), HorarioService.estado(), Config.publica()]);
  res.json({
    ...carrito,
    horario: { abierto: estado.abierto, ventana_recojo: estado.ventana_recojo, proxima_apertura: estado.proxima_apertura ?? null },
    pedidos_habilitados: sitio.pedidos_habilitados,
    mensaje_pedidos_pausados: sitio.mensaje_pedidos_pausados,
  });
}

export async function crearPedido(req, res) {
  const { pedido, creado } = await PedidoService.crear(req.datos.body, req.get('idempotency-key'));
  res.status(creado ? 201 : 200).json(pedido);
}

export async function evento(req, res) {
  await EventoService.registrar(req.datos.body);
  res.status(204).end();
}
