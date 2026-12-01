// Aplicación Express del Core API de Typica (TRD v2.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import env from './config/env.js';
import { estadoBD } from './config/db.js';
import logger from './utils/logger.js';
import { sanearEntrada } from './middlewares/sanear.js';
import { manejarErrores, rutaNoEncontrada } from './middlewares/errores.js';
import publico from './routes/publico.routes.js';
import auth from './routes/auth.routes.js';
import admin from './routes/admin.routes.js';
import superAdmin from './routes/super.routes.js';
import { portalHabilitado, ipPermitida, sinCache } from './middlewares/super.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function crearApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render y Vercel están detrás de un proxy

  // La documentación se monta antes de helmet porque Swagger UI necesita estilos en línea.
  // Documentación OpenAPI (TRD: la API se documenta con OpenAPI y el archivo vive en el repositorio).
  const ruta = path.join(raiz, 'docs', 'openapi.yaml');
  if (fs.existsSync(ruta)) {
    const documento = YAML.parse(fs.readFileSync(ruta, 'utf8'));
    app.get('/api/openapi.json', (_req, res) => res.json(documento));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(documento, { customSiteTitle: 'Typica API' }));
  }

  // Página base del portal Super Admin, servida desde el mismo dominio que la API, con CSP estricta.
  app.use(
    '/superadmin',
    portalHabilitado,
    ipPermitida,
    sinCache,
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
    }),
    express.static(path.join(raiz, 'public', 'superadmin'), { index: 'index.html', fallthrough: false })
  );

  app.use(helmet());
  app.use(
    cors({
      origin: (origen, cb) => {
        // Sin origen: Postman, curl o el propio servidor.
        if (!origen || env.CORS_LISTA.includes(origen)) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      maxAge: 600,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' }, customProps: () => ({ servicio: 'typica-api' }) }));
  app.use(sanearEntrada);

  app.get('/health', (_req, res) => {
    const bd = estadoBD();
    res.status(bd === 'conectada' ? 200 : 503).json({ estado: bd === 'conectada' ? 'ok' : 'degradado', bd, version: process.env.npm_package_version ?? '2.0.0', hora: new Date().toISOString() });
  });

  app.use('/api/super', superAdmin);
  app.use('/api/auth', auth);
  app.use('/api/admin', admin);
  app.use('/api', publico);

  app.use(rutaNoEncontrada);
  app.use(manejarErrores);
  return app;
}

export default crearApp;
