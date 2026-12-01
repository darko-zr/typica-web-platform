import './TimelineItem.css'

// Un hito de la línea de tiempo. `visible` lo decide la línea de tiempo según
// el scroll: al pasar a true, el tramo de línea se dibuja, el punto "llega" al
// final del tramo y el año y el texto aparecen (ver TimelineItem.css).
// El contenido siempre está en el HTML: solo cambia su visibilidad.
function TimelineItem({ year, title, text, visible = false, isLast = false }) {
  const classes = ['timeline-item']
  if (visible) classes.push('timeline-item--visible')
  if (isLast) classes.push('timeline-item--last')

  return (
    <li className={classes.join(' ')}>
      <div className="timeline-item__rail" aria-hidden="true">
        <span className="timeline-item__segment" />
        <span className="timeline-item__dot" />
      </div>

      <div className="timeline-item__content">
        <h3 className="timeline-item__heading">
          <span className="timeline-item__year">{year}</span>
          <span className="timeline-item__title">{title}</span>
        </h3>
        <p className="timeline-item__text">{text}</p>
      </div>
    </li>
  )
}

export default TimelineItem
