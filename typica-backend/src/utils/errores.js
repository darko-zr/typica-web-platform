// Errores de la aplicación con la forma { error: { codigo, mensaje, detalles } } (TRD 4, convenciones).

export class AppError extends Error {
  constructor(status, codigo, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

export const noEncontrado = (mensaje = 'Recurso no encontrado', detalles) => new AppError(404, 'NO_ENCONTRADO', mensaje, detalles);
export const conflicto = (codigo, mensaje, detalles) => new AppError(409, codigo, mensaje, detalles);
export const reglaNegocio = (codigo, mensaje, detalles) => new AppError(422, codigo, mensaje, detalles);
export const noAutorizado = (mensaje = 'Sesión no válida', codigo = 'NO_AUTORIZADO', detalles) => new AppError(401, codigo, mensaje, detalles);
export const prohibido = (mensaje = 'No tienes permiso para esta acción', codigo = 'PROHIBIDO') => new AppError(403, codigo, mensaje);
export const servicioNoDisponible = (mensaje, codigo = 'SERVICIO_NO_DISPONIBLE') => new AppError(503, codigo, mensaje);
export const solicitudInvalida = (mensaje, detalles, codigo = 'VALIDACION') => new AppError(400, codigo, mensaje, detalles);
