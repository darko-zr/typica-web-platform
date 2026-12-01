// ImagenService: subida de fotos a Cloudinary con validación del tipo real y del peso (RF-13, TRD 4.7).
import { v2 as cloudinary } from 'cloudinary';
import env from '../config/env.js';
import { AppError, servicioNoDisponible } from '../utils/errores.js';
import { IMAGEN_MAX_BYTES } from '../config/constantes.js';
import logger from '../utils/logger.js';

if (env.CLOUDINARY_CONFIGURADO) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/** Detecta el tipo por los primeros bytes (no por la extensión). */
export function detectarTipo(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

export function validarImagen(archivo) {
  if (!archivo?.buffer) throw new AppError(400, 'ARCHIVO_REQUERIDO', 'Envía la imagen en el campo "imagen"');
  if (archivo.size > IMAGEN_MAX_BYTES) throw new AppError(413, 'ARCHIVO_DEMASIADO_GRANDE', 'La imagen supera 2 MB');
  const tipo = detectarTipo(archivo.buffer);
  if (!tipo) throw new AppError(415, 'TIPO_NO_ADMITIDO', 'Solo se aceptan imágenes JPG, PNG o WebP');
  return tipo;
}

export async function subir(archivo, subcarpeta = 'productos') {
  validarImagen(archivo);
  if (!env.CLOUDINARY_CONFIGURADO) throw servicioNoDisponible('Cloudinary no está configurado (revisa CLOUDINARY_* en .env)', 'CLOUDINARY_NO_CONFIGURADO');
  try {
    const r = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `${env.CLOUDINARY_CARPETA}/${subcarpeta}`, resource_type: 'image', overwrite: false },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(archivo.buffer);
    });
    return r.public_id;
  } catch (err) {
    logger.error({ err: err?.message }, 'Error al subir a Cloudinary');
    throw servicioNoDisponible('No se pudo subir la imagen. Intenta de nuevo.', 'CLOUDINARY_ERROR');
  }
}

export async function eliminar(publicId) {
  if (!publicId || !env.CLOUDINARY_CONFIGURADO) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    logger.warn({ err: err?.message, publicId }, 'No se pudo eliminar la imagen anterior');
  }
}
