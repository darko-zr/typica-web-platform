// Valida body, query y params con esquemas Zod antes de llegar al controlador (TRD 4, convenciones).
// Los datos validados quedan en req.datos = { body, query, params }.
import { AppError } from '../utils/errores.js';

export function validar(esquemas, { status = 400 } = {}) {
  return (req, _res, next) => {
    req.datos = req.datos ?? {};
    for (const parte of ['body', 'query', 'params']) {
      if (!esquemas[parte]) continue;
      const r = esquemas[parte].safeParse(req[parte] ?? {});
      if (!r.success) {
        const detalles = r.error.issues.map((i) => ({ campo: i.path.join('.') || parte, mensaje: i.message }));
        return next(new AppError(status, 'VALIDACION', 'Hay datos inválidos o incompletos', detalles));
      }
      req.datos[parte] = r.data;
    }
    next();
  };
}
