// Manejador central de errores. Toda respuesta de error tiene la forma
// { error: { codigo, mensaje, detalles } } (TRD 4, convenciones).
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../utils/errores.js';
import logger from '../utils/logger.js';

export function rutaNoEncontrada(req, res) {
  res.status(404).json({ error: { codigo: 'RUTA_NO_ENCONTRADA', mensaje: `No existe ${req.method} ${req.path}` } });
}

// eslint-disable-next-line no-unused-vars
export function manejarErrores(err, req, res, _next) {
  let e = err;

  const statusHttp = err?.status ?? err?.statusCode;
  if (!(err instanceof AppError) && !(err instanceof multer.MulterError) && !err?.type && Number.isInteger(statusHttp) && statusHttp >= 400 && statusHttp < 500) {
    e = new AppError(statusHttp, statusHttp === 404 ? 'NO_ENCONTRADO' : 'SOLICITUD_INVALIDA', statusHttp === 404 ? 'No existe' : 'Solicitud inválida');
  } else if (err instanceof multer.MulterError) {
    e = err.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'ARCHIVO_DEMASIADO_GRANDE', 'El archivo supera el tamaño permitido')
      : new AppError(400, 'ARCHIVO_INVALIDO', 'No se pudo leer el archivo enviado');
  } else if (err?.type === 'entity.parse.failed') {
    e = new AppError(400, 'JSON_INVALIDO', 'El cuerpo de la petición no es JSON válido');
  } else if (err?.type === 'entity.too.large') {
    e = new AppError(413, 'CUERPO_DEMASIADO_GRANDE', 'La petición es demasiado grande');
  } else if (err instanceof mongoose.Error.CastError) {
    e = new AppError(400, 'ID_INVALIDO', `El valor de ${err.path} no es válido`);
  } else if (err instanceof mongoose.Error.ValidationError) {
    e = new AppError(400, 'VALIDACION', 'Hay datos inválidos', Object.values(err.errors).map((x) => ({ campo: x.path, mensaje: x.message })));
  } else if (err?.code === 11000) {
    e = new AppError(409, 'DUPLICADO', 'Ya existe un registro con ese valor', { campos: Object.keys(err.keyPattern ?? {}) });
  } else if (
    err instanceof mongoose.Error.MongooseServerSelectionError ||
    /buffering|not connected|Client must be connected|topology/i.test(err?.message ?? '')
  ) {
    e = new AppError(503, 'BD_NO_DISPONIBLE', 'La base de datos no está disponible en este momento');
  }

  if (!(e instanceof AppError)) {
    const seguimiento = crypto.randomUUID();
    logger.error({ err, seguimiento, ruta: req.originalUrl }, 'Error no controlado');
    return res.status(500).json({ error: { codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado', detalles: { seguimiento } } });
  }

  if (e.status >= 500) logger.warn({ codigo: e.codigo, ruta: req.originalUrl }, e.message);
  const cuerpo = { error: { codigo: e.codigo, mensaje: e.message } };
  if (e.detalles !== undefined) cuerpo.error.detalles = e.detalles;
  res.status(e.status).json(cuerpo);
}
