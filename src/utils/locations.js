// Textos auxiliares de las sucursales.

// 1 → '1 sucursal'; 3 → '3 sucursales'.
export function formatBranchCount(count) {
  return `${count} ${count === 1 ? 'sucursal' : 'sucursales'}`
}

// Resumen bajo el título del listado, calculado a partir de las sucursales que
// se muestran: '3 sucursales en Bolivia' o, si solo hay tarjetas de
// demostración, cuántas son y que sus datos están por confirmar.
export function describeBranches(location) {
  if (location.branchCount > 0) {
    const total = `${formatBranchCount(location.branchCount)} en ${location.name}`
    const pending = location.pendingCount ?? 0
    if (pending === 0) return total
    return `${total} · ${pending} con datos por confirmar`
  }

  const demos = location.branches.filter((branch) => branch.isDemo).length
  if (demos > 0) {
    return `${demos} ${demos === 1 ? 'tarjeta' : 'tarjetas'} de demostración: datos de ${location.name} por confirmar.`
  }
  return `Datos de ${location.name} por confirmar.`
}

// '01', '02'… para la numeración decorativa de las tarjetas.
export function formatOrderNumber(index) {
  return String(index + 1).padStart(2, '0')
}
