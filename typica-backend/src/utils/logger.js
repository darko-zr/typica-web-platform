import pino from 'pino';
import env from '../config/env.js';

// Los logs no registran teléfonos ni tokens (TRD 5, datos personales).
const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.telefono',
      '*.password',
      '*.clave',
      '*.token',
    ],
    censor: '[oculto]',
  },
});

export default logger;
