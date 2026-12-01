// Elimina claves que empiezan con "$" o contienen "." en el cuerpo y en los parámetros,
// para que ningún objeto del usuario se convierta en un operador de MongoDB (TRD 5).

function limpiar(valor, profundidad = 0) {
  if (profundidad > 20 || valor === null || typeof valor !== 'object') return valor;
  if (Array.isArray(valor)) return valor.map((v) => limpiar(v, profundidad + 1));
  for (const clave of Object.keys(valor)) {
    if (clave.startsWith('$') || clave.includes('.')) delete valor[clave];
    else valor[clave] = limpiar(valor[clave], profundidad + 1);
  }
  return valor;
}

export function sanearEntrada(req, _res, next) {
  if (req.body) limpiar(req.body);
  if (req.params) limpiar(req.params);
  next();
}
