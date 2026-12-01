import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'
import './AmbientVideo.css'

// Busca el siguiente video reproducible después de `from`, saltando los que fallaron.
function findNextIndex(from, count, broken) {
  for (let step = 1; step <= count; step += 1) {
    const index = (from + step) % count
    if (!broken.includes(index)) return index
  }
  return from
}

// Video decorativo de fondo: automático, silencioso, sin controles nativos.
// - sources: lista de videos que se reproducen en orden y vuelven a empezar.
// - playbackRate: velocidad de reproducción (1 = normal, 0.75 = más lento).
// Usa dos elementos <video>: mientras uno se reproduce, el siguiente ya se está
// cargando, para que el cambio entre videos no deje huecos.
// Si no hay videos o todos fallan, queda el fondo café del contenedor.
// Con "reducir movimiento" o "ahorro de datos" activado empieza detenido. Incluye un botón discreto
// para pausar o reanudar (WCAG 2.2.2).
function AmbientVideo({ sources = [], playbackRate = 1, className = '' }) {
  const firstRef = useRef(null)
  const secondRef = useRef(null)
  const prefersReducedMotion = usePrefersReducedMotion()

  const count = sources.length
  const isSingle = count === 1

  // slots[n] = índice del video cargado en el elemento n. active = elemento visible.
  const [slots, setSlots] = useState([0, count > 1 ? 1 : 0])
  const [active, setActive] = useState(0)
  const [broken, setBroken] = useState([])
  // null = seguir la preferencia del sistema; 'paused' | 'playing' = elección del usuario.
  const [userChoice, setUserChoice] = useState(null)
  // Estado real de reproducción (puede diferir si el navegador bloquea el autoplay).
  const [isPlaying, setIsPlaying] = useState(false)
  // El video en espera no empieza a descargarse hasta que el visible puede
  // reproducirse completo, para no competir por la conexión.
  const [canLoadStandby, setCanLoadStandby] = useState(false)

  // Con "ahorro de datos" activado en el navegador, el video empieza detenido.
  const [saveData] = useState(() => Boolean(navigator.connection?.saveData))

  const isPaused = userChoice ? userChoice === 'paused' : prefersReducedMotion || saveData
  const allBroken = count === 0 || broken.length >= count

  useEffect(() => {
    const videos = [firstRef.current, secondRef.current]

    videos.forEach((video) => {
      if (!video) return
      // iOS exige que muted esté activo como propiedad para reproducir solo.
      video.muted = true
      video.defaultPlaybackRate = playbackRate
      video.playbackRate = playbackRate
    })

    const current = videos[active]
    const other = videos[1 - active]

    if (other) {
      other.pause()
      other.currentTime = 0
    }

    if (!current) return

    if (isPaused) {
      current.pause()
      return
    }

    // play() puede rechazarse (ahorro de batería, políticas del navegador).
    // En ese caso se mantiene el fotograma actual o el fondo café.
    current.play()?.catch(() => {})
  }, [active, slots, isPaused, playbackRate])

  // Pasa al siguiente video: el elemento en espera se vuelve visible
  // y el que terminó carga el video que vendrá después.
  const advance = (skip = broken) => {
    const next = 1 - active
    setSlots((previous) => {
      const updated = [...previous]
      updated[active] = findNextIndex(previous[next], count, skip)
      return updated
    })
    setActive(next)
  }

  const handleError = (slot) => {
    const index = slots[slot]
    const updatedBroken = broken.includes(index) ? broken : [...broken, index]
    setBroken(updatedBroken)

    if (isSingle) return

    if (slot === active) {
      advance(updatedBroken)
    } else {
      setSlots((previous) => {
        const updated = [...previous]
        updated[slot] = findNextIndex(previous[slot], count, updatedBroken)
        return updated
      })
    }
  }

  // Cambiar el src reinicia la velocidad; se vuelve a aplicar al cargar cada video.
  const applyPlaybackRate = (event) => {
    event.currentTarget.defaultPlaybackRate = playbackRate
    event.currentTarget.playbackRate = playbackRate
  }

  // El botón refleja si el video se está reproduciendo de verdad.
  // Al reanudar se llama a play() aquí mismo para aprovechar el gesto del usuario.
  const handleToggle = () => {
    const current = (active === 0 ? firstRef : secondRef).current

    if (isPlaying) {
      setUserChoice('paused')
      current?.pause()
    } else {
      setUserChoice('playing')
      current?.play()?.catch(() => {})
    }
  }

  const elementSlots = isSingle ? [0] : [0, 1]

  return (
    <>
      <div className={`ambient-video ${className}`.trim()} aria-hidden="true">
        {!allBroken &&
          elementSlots.map((slot) => (
            <video
              key={slot}
              ref={slot === 0 ? firstRef : secondRef}
              className={`ambient-video__media ${slot === active ? 'is-active' : ''}`.trim()}
              src={slot === active || canLoadStandby ? sources[slots[slot]] : undefined}
              autoPlay={slot === active && !isPaused}
              muted
              loop={isSingle}
              playsInline
              preload={isPaused ? 'metadata' : 'auto'}
              tabIndex={-1}
              onLoadedMetadata={applyPlaybackRate}
              onCanPlayThrough={slot === active ? () => setCanLoadStandby(true) : undefined}
              onPlaying={slot === active ? () => setIsPlaying(true) : undefined}
              onPause={slot === active ? () => setIsPlaying(false) : undefined}
              onEnded={slot === active ? () => advance() : undefined}
              onError={() => handleError(slot)}
            />
          ))}
      </div>

      {!allBroken && (
        <button
          type="button"
          className="ambient-video__toggle"
          onClick={handleToggle}
        >
          {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          <span className="visually-hidden">
            {isPlaying ? 'Pausar video de fondo' : 'Reproducir video de fondo'}
          </span>
        </button>
      )}
    </>
  )
}

export default AmbientVideo
