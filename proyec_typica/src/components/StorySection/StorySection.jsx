import { Link } from 'react-router-dom'

import { MASCOTS } from '../../data/media.js'
import { STORY_INTRO } from '../../data/story.js'
import './StorySection.css'

// "Nuestra historia": mascota, título, introducción breve y botón a /nosotros.
function StorySection() {
  const mascot = MASCOTS.perro

  return (
    <section
      id="nosotros"
      className="story scroll-target"
      aria-labelledby="nosotros-titulo"
      tabIndex={-1}
    >
      <div className="story__inner container">
        <div className="story__mascot-wrap">
          <img
            src={mascot.src}
            alt="Mascota de Typica: un perro salchicha"
            width={mascot.width}
            height={mascot.height}
            loading="lazy"
            decoding="async"
            className="story__mascot"
          />
        </div>

        <h2 id="nosotros-titulo" className="story__title">
          {STORY_INTRO.title}
        </h2>

        <p className="story__intro">{STORY_INTRO.text}</p>

        <Link to="/nosotros" className="cta-button">
          {STORY_INTRO.buttonLabel}
        </Link>
      </div>
    </section>
  )
}

export default StorySection
