// Precio en bolivianos: 15 → "15 Bs."; 12.5 → "12,50 Bs." (decimales solo si los tiene).
export function formatPrice(price) {
  if (typeof price !== 'number' || !Number.isFinite(price)) return null
  const amount = Number.isInteger(price) ? String(price) : price.toFixed(2).replace('.', ',')
  return `${amount} Bs.`
}
