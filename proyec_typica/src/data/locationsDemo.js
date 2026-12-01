// SUCURSALES DE DEMOSTRACIÓN (no son establecimientos reales de Typica).
//
// Ya no hacen falta: todas las ciudades tienen sus sucursales registradas en
// locations.js. El mecanismo se conserva por si se necesita probar el diseño
// con datos ficticios: el servicio solo las muestra en países que todavía no
// tengan ninguna sucursal registrada, y siempre marcadas como «Demostración».
// Misma forma que las sucursales de locations.js, más isDemo: true.
//
// Ejemplo: ...demoBranches('la-paz', 3)
export function demoBranches(cityId, count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `demo-${cityId}-${index + 1}`,
    cityId,
    name: `Sucursal de demostración ${index + 1}`,
    address: null,
    image: null,
    openingHours: null,
    phone: null,
    whatsapp: null,
    googleMapsUrl: null,
    latitude: null,
    longitude: null,
    displayOrder: index + 1,
    active: true,
    dataStatus: 'pending',
    isDemo: true,
  }))
}

export const DEMO_BRANCHES = []
