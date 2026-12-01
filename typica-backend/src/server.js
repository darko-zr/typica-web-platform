// Punto de entrada: conecta a MongoDB Atlas, inicia las tareas programadas y levanta el servidor.
import env from './config/env.js';
import { conectarBD, desconectarBD } from './config/db.js';
import { crearApp } from './app.js';
import * as programador from './jobs/programador.js';
import logger from './utils/logger.js';

async function iniciar() {
  try {
    await conectarBD();
  } catch (err) {
    logger.fatal({ err: err.message }, 'No se pudo conectar a MongoDB');
    process.exit(1);
  }

  const detenerTareas = env.JOBS_ACTIVOS ? programador.iniciar() : () => {};
  const servidor = crearApp().listen(env.PORT, () => logger.info(`Typica API escuchando en http://localhost:${env.PORT}`));

  const apagar = async (senal) => {
    logger.info({ senal }, 'Apagando el servidor');
    detenerTareas();
    servidor.close(async () => {
      await desconectarBD();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', apagar);
  process.on('SIGINT', apagar);
}

iniciar();
