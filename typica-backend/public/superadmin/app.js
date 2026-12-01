// MODELO BASE del portal Super Admin (JavaScript sin dependencias).
// Seguridad en el navegador:
// - El access token vive solo en memoria (nunca en localStorage). El refresh va en cookie httpOnly SameSite=Strict.
// - Todo texto del servidor se inserta con textContent (sin innerHTML) para evitar XSS.
// - Cierre de sesión automático tras 15 minutos sin actividad.

const API = '/api/super';
const INACTIVIDAD_MS = 15 * 60 * 1000;

const estado = { token: null, tokenTemporal: null, usuario: null, sesionExpira: null, paginaAuditoria: 1, totalAuditoria: 0, temporizador: null };
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

/** Crea un elemento con texto seguro: h('td', {class:'x'}, 'texto', otroNodo) */
function h(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v === true ? '' : v);
  }
  for (const hijo of hijos.flat()) el.append(hijo instanceof Node ? hijo : document.createTextNode(hijo ?? ''));
  return el;
}

const fecha = (v) => (v ? new Date(v).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) : '—');

// ---------------------------------------------------------------- API

class ErrorApi extends Error {
  constructor(status, cuerpo) {
    super(cuerpo?.error?.mensaje ?? `Error ${status}`);
    this.status = status;
    this.codigo = cuerpo?.error?.codigo;
    this.detalles = cuerpo?.error?.detalles;
  }
}

async function api(ruta, { method = 'GET', cuerpo, codigo2fa, reintento = true, crudo = false } = {}) {
  const cabeceras = {};
  if (cuerpo !== undefined) cabeceras['content-type'] = 'application/json';
  if (estado.token) cabeceras.authorization = `Bearer ${estado.token}`;
  if (codigo2fa) cabeceras['x-codigo-2fa'] = codigo2fa;
  const r = await fetch(API + ruta, { method, headers: cabeceras, body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined, credentials: 'same-origin' });
  if (r.status === 401 && reintento && estado.token && !ruta.startsWith('/auth/')) {
    if (await renovar()) return api(ruta, { method, cuerpo, codigo2fa, reintento: false, crudo });
    mostrarAcceso('Tu sesión terminó. Inicia sesión de nuevo.');
    throw new ErrorApi(401, { error: { mensaje: 'Sesión terminada' } });
  }
  if (crudo && r.ok) return r;
  const datos = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new ErrorApi(r.status, datos);
  return datos;
}

async function renovar() {
  try {
    const r = await fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'same-origin' });
    if (!r.ok) return false;
    aplicarSesion(await r.json());
    return true;
  } catch {
    return false;
  }
}

function aplicarSesion(s) {
  estado.token = s.access_token;
  estado.usuario = s.usuario;
  estado.sesionExpira = s.sesion_expira;
}

/** Pide el código 2FA en un diálogo. Devuelve el código o null si se cancela. */
function pedirCodigo(titulo = 'Confirma con tu código') {
  const d = $('#dialogo-codigo');
  $('#dialogo-titulo').textContent = titulo;
  const input = d.querySelector('input');
  input.value = '';
  d.showModal();
  input.focus();
  return new Promise((resolve) => {
    d.addEventListener('close', () => resolve(d.returnValue === 'ok' && /^\d{6}$/.test(input.value) ? input.value : null), { once: true });
  });
}

function mostrarMensaje(titulo, texto, valor = '') {
  $('#mensaje-titulo').textContent = titulo;
  $('#mensaje-texto').textContent = texto;
  $('#mensaje-valor').textContent = valor;
  $('#mensaje-valor').hidden = !valor;
  $('#dialogo-mensaje').showModal();
}

function aviso(texto, esError = false) {
  const a = $('#aviso');
  a.textContent = texto;
  a.classList.toggle('error-aviso', esError);
  a.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => (a.hidden = true), 6000);
}

/** Ejecuta una acción crítica pidiendo el código 2FA. */
async function accionCritica(titulo, fn) {
  const codigo = await pedirCodigo(titulo);
  if (!codigo) return;
  try {
    await fn(codigo);
  } catch (err) {
    aviso(err.message, true);
  }
}

// ---------------------------------------------------------------- acceso

function verForm(id) {
  for (const f of ['#form-login', '#form-2fa', '#form-enrolar', '#panel-codigos']) $(f).hidden = f !== id;
  $('#error-acceso').textContent = '';
  $(id).querySelector('input')?.focus();
}

function mostrarAcceso(mensaje = '') {
  estado.token = null;
  clearTimeout(estado.temporizador);
  $('#vista-portal').hidden = true;
  $('#vista-acceso').hidden = false;
  verForm('#form-login');
  $('#error-acceso').textContent = mensaje;
}

function errorAcceso(err) {
  let texto = err.message;
  if (err.detalles?.intentos_restantes !== undefined) texto += ` Intentos restantes: ${err.detalles.intentos_restantes}.`;
  $('#error-acceso').textContent = texto;
}

$('#form-login').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const datos = Object.fromEntries(new FormData(ev.target));
  try {
    const r = await api('/auth/login', { method: 'POST', cuerpo: datos });
    estado.tokenTemporal = r.token_temporal;
    ev.target.reset();
    if (r.paso === 'enrolar') {
      $('#qr').src = r.qr;
      $('#secreto').textContent = r.secreto.replace(/(.{4})/g, '$1 ').trim();
      verForm('#form-enrolar');
    } else {
      verForm('#form-2fa');
    }
  } catch (err) {
    errorAcceso(err);
  }
});

$('#alternar-recuperacion').addEventListener('click', () => {
  const app = $('[data-modo="app"]');
  const rec = $('[data-modo="recuperacion"]');
  app.hidden = !app.hidden;
  rec.hidden = !rec.hidden;
  $('#alternar-recuperacion').textContent = rec.hidden ? 'Usar un código de recuperación' : 'Usar la app autenticadora';
});

$('#form-2fa').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const cuerpo = { token_temporal: estado.tokenTemporal };
  if ($('[data-modo="recuperacion"]').hidden) cuerpo.codigo = f.get('codigo');
  else cuerpo.codigo_recuperacion = String(f.get('codigo_recuperacion')).toUpperCase();
  try {
    aplicarSesion(await api('/auth/2fa', { method: 'POST', cuerpo }));
    ev.target.reset();
    entrarAlPortal();
  } catch (err) {
    errorAcceso(err);
    if (err.codigo === 'TOKEN_2FA_INVALIDO' || err.status === 429) setTimeout(() => verForm('#form-login'), 2500);
  }
});

$('#form-enrolar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    const r = await api('/auth/2fa/activar', { method: 'POST', cuerpo: { token_temporal: estado.tokenTemporal, codigo: new FormData(ev.target).get('codigo') } });
    aplicarSesion(r);
    ev.target.reset();
    $('#qr').removeAttribute('src');
    $('#lista-codigos').replaceChildren(...r.codigos_recuperacion.map((c) => h('li', {}, c)));
    verForm('#panel-codigos');
  } catch (err) {
    errorAcceso(err);
  }
});

$('#copiar-codigos').addEventListener('click', () => navigator.clipboard?.writeText($$('#lista-codigos li').map((li) => li.textContent).join('\n')));
$('#codigos-listos').addEventListener('click', () => {
  $('#lista-codigos').replaceChildren();
  entrarAlPortal();
});

// ---------------------------------------------------------------- portal

function reiniciarInactividad() {
  clearTimeout(estado.temporizador);
  estado.temporizador = setTimeout(async () => {
    await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'same-origin' });
    mostrarAcceso('Se cerró la sesión por inactividad.');
  }, INACTIVIDAD_MS);
}
['click', 'keydown'].forEach((e) => document.addEventListener(e, () => estado.token && reiniciarInactividad()));

// Renueva el access token antes de que venza (dura 10 minutos).
setInterval(() => estado.token && renovar(), 8 * 60 * 1000);

function entrarAlPortal() {
  $('#vista-acceso').hidden = true;
  $('#vista-portal').hidden = false;
  $('#usuario-email').textContent = estado.usuario?.email ?? '';
  $('#sesion-expira').textContent = estado.sesionExpira ? `Sesión hasta ${fecha(estado.sesionExpira)}` : '';
  reiniciarInactividad();
  if (estado.usuario?.debe_cambiar_clave) {
    irA('cuenta');
    aviso('Por seguridad, cambia la contraseña temporal antes de continuar.', true);
  } else irA('resumen');
}

const TITULOS = { resumen: 'Resumen', usuarios: 'Usuarios', configuracion: 'Configuración del sitio', auditoria: 'Auditoría', cuenta: 'Mi cuenta' };
const CARGAS = { resumen: cargarResumen, usuarios: cargarUsuarios, configuracion: cargarConfiguracion, auditoria: cargarAuditoria, cuenta: cargarCuenta };

function irA(seccion) {
  if (estado.usuario?.debe_cambiar_clave && seccion !== 'cuenta') seccion = 'cuenta';
  $$('.menu__item').forEach((b) => b.classList.toggle('activo', b.dataset.seccion === seccion));
  $$('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== seccion));
  $('#titulo-seccion').textContent = TITULOS[seccion];
  CARGAS[seccion]().catch((err) => aviso(err.message, true));
}
$$('.menu__item').forEach((b) => b.addEventListener('click', () => irA(b.dataset.seccion)));

$('#salir').addEventListener('click', async () => {
  await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'same-origin' });
  mostrarAcceso('Sesión cerrada.');
});

// ---------------------------------------------------------------- resumen

function indicador(titulo, valor, clase = '') {
  return h('div', { class: `indicador ${clase}` }, h('small', {}, titulo), h('strong', {}, String(valor)));
}

async function cargarResumen() {
  const { sistema: s, seguridad: g } = await api('/resumen');
  const fallidos = Object.values(g.ultimas_24h).reduce((a, b) => a + b, 0);
  $('#tarjetas-resumen').replaceChildren(
    indicador('Base de datos', s.base_de_datos.estado === 'conectada' ? `OK · ${s.base_de_datos.ping_ms} ms` : s.base_de_datos.estado, s.base_de_datos.estado === 'conectada' ? 'ok' : 'mal'),
    indicador('Servicio de IA', s.servicio_ia.disponible ? 'Disponible' : 'No responde', s.servicio_ia.disponible ? 'ok' : 'mal'),
    indicador('Pedidos en línea', s.sitio.pedidos_habilitados ? 'Activos' : 'Pausados', s.sitio.pedidos_habilitados ? 'ok' : 'mal'),
    indicador('Mantenimiento', s.sitio.modo_mantenimiento ? 'Activado' : 'No', s.sitio.modo_mantenimiento ? 'mal' : 'ok'),
    indicador('Pedidos hoy', s.conteos.pedidos_hoy),
    indicador('Pedidos en curso', s.conteos.pedidos_en_curso),
    indicador('Productos agotados', `${s.conteos.productos_agotados} de ${s.conteos.productos_activos}`),
    indicador('Sesiones activas', g.sesiones_activas),
    indicador('Accesos fallidos (24 h)', fallidos, fallidos > 10 ? 'mal' : ''),
    indicador('Cuentas bloqueadas', g.cuentas_bloqueadas.length, g.cuentas_bloqueadas.length ? 'mal' : ''),
    indicador('Registros de auditoría', s.conteos.registros_auditoria)
  );
  $('#tabla-accesos').replaceChildren(...(g.accesos_super_recientes.length ? g.accesos_super_recientes.map((a) => h('tr', {}, h('td', {}, fecha(a.fecha)), h('td', {}, a.email ?? ''), h('td', {}, a.ip ?? ''), h('td', {}, a.metodo ?? ''))) : [h('tr', {}, h('td', { colspan: 4 }, 'Sin registros'))]));
  $('#tabla-bloqueadas').replaceChildren(...(g.cuentas_bloqueadas.length ? g.cuentas_bloqueadas.map((u) => h('tr', {}, h('td', {}, `${u.nombre} (${u.email})`), h('td', {}, u.rol), h('td', {}, fecha(u.hasta)))) : [h('tr', {}, h('td', { colspan: 3 }, 'Ninguna'))]));
}

$('#cerrar-todas').addEventListener('click', () =>
  accionCritica('Cerrar todas las sesiones', async (codigo) => {
    const r = await api('/seguridad/cerrar-sesiones', { method: 'POST', codigo2fa: codigo });
    aviso(`Se cerraron las sesiones de ${r.usuarios_afectados} usuario(s).`);
    cargarResumen();
  })
);

// ---------------------------------------------------------------- usuarios

async function cargarUsuarios() {
  const q = new URLSearchParams();
  if ($('#buscar-usuario').value) q.set('q', $('#buscar-usuario').value);
  if ($('#filtro-rol').value) q.set('rol', $('#filtro-rol').value);
  const { usuarios } = await api(`/usuarios?${q}`);
  $('#tabla-usuarios').replaceChildren(...usuarios.map(filaUsuario));
}

function filaUsuario(u) {
  const estadoTxt = !u.activo ? h('span', { class: 'etiqueta mal' }, 'Inactivo') : u.bloqueado ? h('span', { class: 'etiqueta mal' }, 'Bloqueado') : h('span', { class: 'etiqueta ok' }, 'Activo');
  const acciones = h('div', { class: 'acciones-fila' });
  if (u.editable) {
    const boton = (texto, fn) => h('button', { class: 'boton boton--chico', onclick: fn }, texto);
    if (u.bloqueado) acciones.append(boton('Desbloquear', async () => { await api(`/usuarios/${u.id}/desbloquear`, { method: 'POST' }); aviso('Usuario desbloqueado'); cargarUsuarios(); }));
    acciones.append(
      boton(u.activo ? 'Desactivar' : 'Activar', () => accionCritica(u.activo ? 'Desactivar usuario' : 'Activar usuario', async (codigo) => { await api(`/usuarios/${u.id}`, { method: 'PATCH', cuerpo: { activo: !u.activo }, codigo2fa: codigo }); cargarUsuarios(); })),
      boton(u.rol === 'admin' ? 'Hacer personal' : 'Hacer admin', () => accionCritica('Cambiar rol', async (codigo) => { await api(`/usuarios/${u.id}`, { method: 'PATCH', cuerpo: { rol: u.rol === 'admin' ? 'personal' : 'admin' }, codigo2fa: codigo }); cargarUsuarios(); })),
      boton('Restablecer clave', () => accionCritica('Restablecer contraseña', async (codigo) => {
        const r = await api(`/usuarios/${u.id}/restablecer-clave`, { method: 'POST', codigo2fa: codigo });
        mostrarMensaje('Contraseña temporal', `Entrégala a ${u.nombre} por un medio seguro. Deberá cambiarla al entrar. No se volverá a mostrar.`, r.clave_temporal);
        cargarUsuarios();
      })),
      boton('Cerrar sesiones', async () => { await api(`/usuarios/${u.id}/cerrar-sesiones`, { method: 'POST' }); aviso('Sesiones cerradas'); cargarUsuarios(); })
    );
  } else acciones.append(h('small', {}, 'Solo por consola'));
  const rol = { superadmin: 'Super admin', admin: 'Administrador', personal: 'Personal' }[u.rol];
  return h('tr', {}, h('td', {}, u.nombre), h('td', {}, u.email), h('td', {}, rol), h('td', {}, estadoTxt), h('td', {}, fecha(u.ultimo_acceso)), h('td', {}, String(u.sesiones_activas)), h('td', {}, acciones));
}

let busqueda;
$('#buscar-usuario').addEventListener('input', () => { clearTimeout(busqueda); busqueda = setTimeout(cargarUsuarios, 300); });
$('#filtro-rol').addEventListener('change', cargarUsuarios);

$('#form-usuario').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const cuerpo = Object.fromEntries(new FormData(ev.target));
  accionCritica('Crear usuario', async (codigo) => {
    const r = await api('/usuarios', { method: 'POST', cuerpo, codigo2fa: codigo });
    ev.target.reset();
    mostrarMensaje('Usuario creado', `Entrega esta contraseña temporal a ${r.usuario.nombre} por un medio seguro. Deberá cambiarla al entrar.`, r.clave_temporal);
    cargarUsuarios();
  });
});

// ---------------------------------------------------------------- configuración

const FUNCIONES = { prediccion: 'Predicción de demanda', recomendaciones: 'Sugerencias "Va bien con"', asistente: 'Chat IA del panel' };

async function cargarConfiguracion() {
  const c = await api('/configuracion');
  const f = $('#form-config');
  f.nombre_negocio.value = c.nombre_negocio ?? '';
  f.whatsapp_phone.value = c.whatsapp_phone ?? '';
  f.whatsapp_phone.placeholder = `Actual: ${c.whatsapp_efectivo}`;
  f.pedidos_habilitados.checked = c.pedidos_habilitados;
  f.mensaje_pedidos_pausados.value = c.mensaje_pedidos_pausados ?? '';
  f.modo_mantenimiento.checked = c.modo_mantenimiento;
  f.mensaje_mantenimiento.value = c.mensaje_mantenimiento ?? '';
  f['aviso.activo'].checked = c.aviso?.activo ?? false;
  f['aviso.texto'].value = c.aviso?.texto ?? '';
  f['aviso.tipo'].value = c.aviso?.tipo ?? 'info';
  $('#funciones').replaceChildren(
    ...Object.entries(FUNCIONES).map(([k, nombre]) => {
      const valor = c.funciones?.[k];
      const sel = h('select', { name: `funciones.${k}` }, h('option', { value: '' }, `Según el servidor (${c.funciones_efectivas[k] ? 'activa' : 'apagada'})`), h('option', { value: 'true' }, 'Activada'), h('option', { value: 'false' }, 'Apagada'));
      sel.value = valor === null || valor === undefined ? '' : String(valor);
      return h('label', {}, nombre, sel);
    })
  );
}

$('#form-config').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const funciones = {};
  for (const k of Object.keys(FUNCIONES)) {
    const v = f[`funciones.${k}`].value;
    funciones[k] = v === '' ? null : v === 'true';
  }
  const cuerpo = {
    nombre_negocio: f.nombre_negocio.value.trim(),
    whatsapp_phone: f.whatsapp_phone.value.trim() || null,
    pedidos_habilitados: f.pedidos_habilitados.checked,
    mensaje_pedidos_pausados: f.mensaje_pedidos_pausados.value.trim(),
    modo_mantenimiento: f.modo_mantenimiento.checked,
    mensaje_mantenimiento: f.mensaje_mantenimiento.value.trim(),
    aviso: { activo: f['aviso.activo'].checked, texto: f['aviso.texto'].value.trim(), tipo: f['aviso.tipo'].value },
    funciones,
  };
  accionCritica('Guardar configuración', async (codigo) => {
    await api('/configuracion', { method: 'PATCH', cuerpo, codigo2fa: codigo });
    aviso('Configuración guardada');
    cargarConfiguracion();
  });
});

// ---------------------------------------------------------------- auditoría

function filtrosAuditoria() {
  const q = new URLSearchParams();
  for (const [k, v] of new FormData($('#form-auditoria'))) if (v) q.set(k, v);
  return q;
}

async function cargarAuditoria() {
  const q = filtrosAuditoria();
  q.set('pagina', estado.paginaAuditoria);
  q.set('limite', 50);
  const r = await api(`/auditoria?${q}`);
  estado.totalAuditoria = r.total;
  $('#tabla-auditoria').replaceChildren(
    ...r.entradas.map((e) =>
      h('tr', {}, h('td', {}, String(e.seq)), h('td', {}, fecha(e.fecha)), h('td', {}, e.actor_email ?? '—'), h('td', {}, e.accion), h('td', {}, [e.recurso, e.recurso_id].filter(Boolean).join(' ')), h('td', {}, h('span', { class: `etiqueta ${e.resultado === 'ok' ? 'ok' : 'mal'}` }, e.resultado)), h('td', {}, e.ip ?? ''))
    )
  );
  const paginas = Math.max(1, Math.ceil(r.total / 50));
  $('#pag-info').textContent = `Página ${estado.paginaAuditoria} de ${paginas} · ${r.total} registros`;
  $('#pag-anterior').disabled = estado.paginaAuditoria <= 1;
  $('#pag-siguiente').disabled = estado.paginaAuditoria >= paginas;
}

$('#form-auditoria').addEventListener('submit', (ev) => { ev.preventDefault(); estado.paginaAuditoria = 1; cargarAuditoria().catch((e) => aviso(e.message, true)); });
$('#pag-anterior').addEventListener('click', () => { estado.paginaAuditoria--; cargarAuditoria(); });
$('#pag-siguiente').addEventListener('click', () => { estado.paginaAuditoria++; cargarAuditoria(); });

$('#verificar-auditoria').addEventListener('click', async () => {
  const r = await api('/auditoria/verificar');
  $('#resultado-verificacion').textContent = r.ok
    ? `✔ Cadena íntegra: ${r.total} registros verificados.`
    : `✖ Se detectó una alteración en el registro #${r.error.seq}: ${r.error.motivo}.`;
});

$('#exportar-auditoria').addEventListener('click', async () => {
  const q = filtrosAuditoria();
  q.set('formato', 'csv');
  const r = await api(`/auditoria?${q}`, { crudo: true });
  const url = URL.createObjectURL(await r.blob());
  h('a', { href: url, download: 'typica_auditoria.csv' }).click();
  URL.revokeObjectURL(url);
});

// ---------------------------------------------------------------- mi cuenta

async function cargarCuenta() {
  const yo = await api('/auth/yo');
  $('#codigos-restantes').textContent = `Te quedan ${yo.codigos_recuperacion_restantes} códigos de recuperación sin usar.`;
}

$('#form-clave').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const cuerpo = Object.fromEntries(new FormData(ev.target));
  accionCritica('Cambiar contraseña', async (codigo) => {
    aplicarSesion(await api('/auth/clave', { method: 'PATCH', cuerpo, codigo2fa: codigo }));
    ev.target.reset();
    aviso('Contraseña actualizada. Se cerraron tus otras sesiones.');
    if (estado.usuario.debe_cambiar_clave === false) irA('resumen');
  });
});

$('#regenerar-codigos').addEventListener('click', () =>
  accionCritica('Generar códigos nuevos', async (codigo) => {
    const r = await api('/auth/2fa/codigos-recuperacion', { method: 'POST', codigo2fa: codigo });
    mostrarMensaje('Códigos de recuperación nuevos', 'Los anteriores dejaron de servir. Guárdalos en un lugar seguro.', r.codigos_recuperacion.join('  '));
    cargarCuenta();
  })
);

// ---------------------------------------------------------------- inicio

(async () => {
  if (await renovar()) entrarAlPortal();
  else mostrarAcceso();
})();
