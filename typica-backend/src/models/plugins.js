// Convierte los documentos a JSON listo para el frontend:
// - Decimal128 pasa a número (36.5), nunca a { $numberDecimal }.
// - Se agrega "id" como texto y se quita "__v".

function convertir(valor) {
  if (valor === null || valor === undefined) return valor;
  if (valor?._bsontype === 'Decimal128') return Number(valor.toString());
  if (valor?._bsontype === 'ObjectId') return valor.toString();
  if (valor instanceof Date) return valor;
  if (Array.isArray(valor)) return valor.map(convertir);
  if (typeof valor === 'object') {
    for (const k of Object.keys(valor)) valor[k] = convertir(valor[k]);
  }
  return valor;
}

export function jsonLimpio(schema, { ocultar = [] } = {}) {
  const transform = (_doc, ret) => {
    if (ret._id !== undefined) ret.id = String(ret._id);
    delete ret.__v;
    for (const campo of ocultar) delete ret[campo];
    return convertir(ret);
  };
  schema.set('toJSON', { virtuals: false, transform });
  schema.set('toObject', { virtuals: false });
}

export { convertir as convertirParaJson };
