import { useEffect, useRef, useState } from 'react'

import TimelineItem from '../TimelineItem/TimelineItem.jsx'
import './Timeline.css'


// Línea de tiempo vertical. milestones: [{ year, title, text }] en orden.
// Una guía tenue recorre toda la línea; cada hito dibuja encima su tramo rojo
// al aparecer, así la historia avanza año por año con el scroll.
//
// Se revelan todos los hitos cuyo borde superior ya entró en la ventana,
// incluidos los que quedaron por encima de la ventana: si se salta directamente
// más abajo (tecla Fin, un enlace con #, "buscar en la página"), ningún hito
// queda oculto. Una vez revelados todos, deja de escuchar el scroll.
function Timeline({ milestones }) {
  const listRef = useRef(null)
  const [revealed, setRevealed] = useState(0)
  const allRevealed = revealed >= milestones.length

  useEffect(() => {
    const list = listRef.current
    if (!list || allRevealed) return undefined

    let frame = 0
    const measure = () => {
      frame = 0
      // Cantidad de hitos (desde el primero) que ya asomaron en la ventana o
      // quedaron atrás: cualquier parte visible de un hito basta para revelarlo,
      // así ningún texto que el navegador muestre (scroll, tecla Fin, enlace con #,
      // "buscar en la página") queda invisible.
      const count = [...list.children].filter(
        (item) => item.getBoundingClientRect().top < window.innerHeight,
      ).length
      setRevealed((current) => Math.max(current, count))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }

    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [allRevealed])

  return (
    // role="list": Safari quita la semántica de lista cuando list-style es none.
    <ol ref={listRef} className="timeline" role="list">
      {milestones.map((milestone, index) => (
        <TimelineItem
          key={milestone.year}
          year={milestone.year}
          title={milestone.title}
          text={milestone.text}
          visible={index < revealed}
          isLast={index === milestones.length - 1}
        />
      ))}
    </ol>
  )
}

export default Timeline
