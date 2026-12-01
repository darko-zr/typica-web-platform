import mongoose from 'mongoose';
import env from './env.js';
import logger from '../utils/logger.js';

// Sin buffer: si la base no está conectada, la petición falla de inmediato con 503
// en lugar de quedar esperando.
mongoose.set('bufferCommands', false);
mongoose.set('strictQuery', true);
// La protección contra inyección de operadores ($gt, $ne...) la hacen los esquemas Zod
// y el middleware sanearEntrada: ningún valor del usuario llega como objeto a un filtro.

export async function conectarBD(uri = env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI no está definida. Copia .env.example a .env y completa la cadena de MongoDB Atlas.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  logger.info({ base: mongoose.connection.name }, 'Conectado a MongoDB');
  if (env.CREAR_INDICES) await crearIndices();
  return mongoose.connection;
}

/**
 * Crea las colecciones (necesario para usarlas dentro de transacciones) y los índices del TRD, sección 3.
 * Es idempotente: si ya existen, no cambia nada.
 */
export async function crearIndices() {
  for (const modelo of Object.values(mongoose.models)) {
    try {
      await modelo.createCollection();
    } catch (err) {
      if (err?.codeName !== 'NamespaceExists' && err?.code !== 48) throw err;
    }
    await modelo.createIndexes();
  }
  logger.info('Colecciones e índices verificados');
}

export async function desconectarBD() {
  await mongoose.disconnect();
}

export function estadoBD() {
  return ['desconectada', 'conectada', 'conectando', 'desconectando'][mongoose.connection.readyState] ?? 'desconocido';
}
