import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'

import { useInView } from '../../hooks/useInView.js'
import { usePageVisible } from '../../hooks/usePageVisible.js'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'
import Photo from '../Photo/Photo.jsx'
import './PhotoCarousel.css'

// Tiempo que se muestra cada foto antes de pasar a la siguiente.
const AUTOPLAY_DELAY = 6000
// Distancia mínima (px) de un deslizamiento horizontal para cambiar de foto.
const SWIPE_THRESHOLD = 40

// Carrusel de fotos: una foto visible a la vez que cambia sola cada 6 segundos.
// - Un indicador por foto para elegirla; flechas del teclado (con el foco
//   dentro del carrusel) y deslizamiento táctil con un dedo.
// - Botón para pausar o reanudar (primero en el orden de lectura). El cambio
//   automático también se detiene:
//     · al llevar el foco de teclado a cualquier control (hasta reanudarlo con el botón);
//     · mientras el cursor está encima o un dedo lo está deslizando;
//     · fuera de pantalla o con la pestaña en segundo plano;
//     · con prefers-reduced-motion no arranca solo (se puede reanudar con el botón).
// - Todas las fotos ocupan el mismo marco: el carrusel nunca cambia de tamaño.
//   Cambian con un fundido (sin transición con movimiento reducido).
// - Los lectores de pantalla oyen los cambios hechos a mano, no los automáticos.
// images: [{ src, srcSet?, width, height, alt, position?, sizes? }]
//   sizes (opcional) reemplaza al general: una foto más apaisada que el marco
//   se dibuja más ancha que él al recortarse.
// label: nombre accesible del carrusel. sizes: ancho de la foto en pantalla.
function PhotoCarousel({ images, label, sizes = '100vw', className = '' }) {
  const [current, setCurrent] = useState(0)
  // Fotos ya mostradas: se mantienen montadas (el fundido necesita la saliente)
  const [seen, setSeen] = useState(() => new Set([0]))
  // null = la persona aún no eligió: decide prefers-reduced-motion
  const [userPaused, setUserPaused] = useState(null)
  const [isHovered, setIsHovered] = useState(false)
  const [isTouching, setIsTouching] = useState(false)
  // Texto de la región viva: solo cambia al navegar a mano. `count` alterna un
  // espacio final para que un mensaje repetido también se anuncie.
  const [announcement, setAnnouncement] = useState({ text: '', count: 0 })
  const prefersReducedMotion = usePrefersReducedMotion()
  const pageVisible = usePageVisible()
  const rootRef = useRef(null)
  // Solo cambia sola mientras al menos un cuarto del carrusel está en pantalla
  const inView = useInView(rootRef, { threshold: 0.25 })
  // Gesto táctil en curso: { id, x, y, cancelled } y el vigilante de un segundo dedo
  const gesture = useRef(null)
  const stopWatching = useRef(null)
  const total = images.length

  const isPaused = userPaused ?? prefersReducedMotion
  const isRotating = !isPaused && !isHovered && !isTouching && inView && pageVisible && total > 1

  const show = (index) => {
    const target = (index + total) % total
    setCurrent(target)
    setSeen((previousSeen) =>
      previousSeen.has(target) ? previousSeen : new Set(previousSeen).add(target),
    )
    return target
  }

  // Navegación a mano (indicadores, teclado, gesto): se anuncia
  const goTo = (index) => {
    const target = show(index)
    setAnnouncement((previousAnnouncement) => ({
      text: `Foto ${target + 1} de ${total}: ${images[target].alt}`,
      count: previousAnnouncement.count + 1,
    }))
  }
  const previous = () => goTo(current - 1)
  const next = () => goTo(current + 1)
  // Solo se descargan la foto actual, las ya vistas y la siguiente (precarga)
  const shouldMount = (index) => seen.has(index) || index === (current + 1) % total

  // Cambio automático: cada foto cuenta sus 6 segundos desde que aparece
  // (también tras elegir una a mano o al reanudar).
  useEffect(() => {
    if (!isRotating) return undefined
    const timer = window.setTimeout(() => {
      const target = (current + 1) % total
      setCurrent(target)
      setSeen((previousSeen) =>
        previousSeen.has(target) ? previousSeen : new Set(previousSeen).add(target),
      )
    }, AUTOPLAY_DELAY)
    return () => window.clearTimeout(timer)
  }, [current, isRotating, total])

  // Al desmontar, se deja de vigilar un posible segundo dedo
  useEffect(() => () => stopWatching.current?.(), [])

  // Las flechas del teclado cambian de foto y detienen el cambio automático
  // (aunque el control ya tuviera el foco por un clic anterior).
  const handleKeyDown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    setUserPaused(true)
    if (event.key === 'ArrowLeft') previous()
    else next()
  }

  // El foco de teclado en cualquier control detiene el cambio automático hasta
  // que la persona lo reanude con el botón (patrón de carrusel de WAI-ARIA).
  const handleFocus = (event) => {
    if (event.target.matches(':focus-visible')) setUserPaused(true)
  }

  const endGesture = () => {
    gesture.current = null
    stopWatching.current?.()
    stopWatching.current = null
    setIsTouching(false)
  }

  // Deslizamiento: solo con un dedo o el lápiz. Cualquier otro contacto en la
  // página durante el gesto (zoom con dos dedos) lo invalida.
  const handlePointerDown = (event) => {
    // Un contacto no principal significa que ya hay otro dedo en la pantalla
    if (event.pointerType === 'mouse' || !event.isPrimary || gesture.current) return
    const start = { id: event.pointerId, x: event.clientX, y: event.clientY, cancelled: false }
    gesture.current = start
    const watchSecondPointer = (other) => {
      if (other.pointerId !== start.id) start.cancelled = true
    }
    document.addEventListener('pointerdown', watchSecondPointer, true)
    stopWatching.current = () =>
      document.removeEventListener('pointerdown', watchSecondPointer, true)
    setIsTouching(true)
  }

  const handlePointerUp = (event) => {
    const start = gesture.current
    if (!start || start.id !== event.pointerId) return
    endGesture()
    if (start.cancelled) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return
    if (dx < 0) next()
    else previous()
  }

  const handlePointerAbort = (event) => {
    if (gesture.current?.id === event.pointerId) endGesture()
  }

  return (
    <div
      ref={rootRef}
      className={`photo-carousel ${className}`.trim()}
      role="region"
      aria-roledescription="carrusel"
      aria-label={label}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
    >
      <div
        className="photo-carousel__viewport"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerAbort}
        onLostPointerCapture={handlePointerAbort}
      >
        {/* Primero en el DOM (control antes del contenido que rota); su
            posición en pantalla la fija el CSS */}
        <button
          type="button"
          className="photo-carousel__toggle"
          onClick={() => setUserPaused(!isPaused)}
          aria-label={
            isPaused
              ? 'Reanudar el cambio automático de fotos'
              : 'Pausar el cambio automático de fotos'
          }
        >
          {isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>

        {images.map((image, index) => {
          const isCurrent = index === current
          return (
            <div
              key={image.src}
              className={`photo-carousel__slide${isCurrent ? ' photo-carousel__slide--current' : ''}`}
              role="group"
              aria-roledescription="foto"
              aria-label={`${index + 1} de ${total}`}
              aria-hidden={!isCurrent}
            >
              {shouldMount(index) && (
                <Photo
                  image={image}
                  sizes={image.sizes ?? sizes}
                  className="photo-carousel__image"
                />
              )}
            </div>
          )
        })}

        <div className="photo-carousel__dots">
          {images.map((image, index) => (
            <button
              key={image.src}
              type="button"
              className="photo-carousel__dot"
              onClick={() => goTo(index)}
              aria-label={`Mostrar foto ${index + 1} de ${total}`}
              aria-current={index === current ? 'true' : undefined}
            />
          ))}
        </div>
      </div>

      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement.text}
        {announcement.count % 2 === 1 ? ' ' : ''}
      </p>
    </div>
  )
}

export default PhotoCarousel
