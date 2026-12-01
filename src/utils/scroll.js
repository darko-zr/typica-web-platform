const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

// Desplaza la página hasta un elemento: suave, salvo que el usuario prefiera
// reducir el movimiento. La compensación de la barra móvil fija se hace en CSS
// con scroll-margin-top (clase .scroll-target).
// Con focus: true, mueve también el foco al elemento (útil para lectores de pantalla).
export function scrollToElement(element, { focus = false } = {}) {
  if (!element) return

  const reduceMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches
  element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })

  if (focus) element.focus({ preventScroll: true })
}
