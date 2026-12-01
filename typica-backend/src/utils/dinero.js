// Los precios se guardan como Decimal128 (bolivianos con 2 decimales, RN-07)
// y todos los cálculos se hacen en centavos enteros para evitar errores de redondeo.
import mongoose from 'mongoose';

const { Decimal128 } = mongoose.Types;

export function aCentavos(valor) {
  if (valor === null || valor === undefined) return 0;
  const n = Number(typeof valor === 'object' ? valor.toString() : valor);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function aDecimal(centavos) {
  return Decimal128.fromString((centavos / 100).toFixed(2));
}

export function precioADecimal(valor) {
  return aDecimal(aCentavos(valor));
}

export function aNumero(centavos) {
  return Math.round(centavos) / 100;
}

// "Bs 36,00" como en el mensaje de WhatsApp (TRD 4.3).
export function formatoBs(centavos) {
  const negativo = centavos < 0;
  const [entero, dec] = (Math.abs(centavos) / 100).toFixed(2).split('.');
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negativo ? '-' : ''}Bs ${conMiles},${dec}`;
}

export function esPrecioValido(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
}
