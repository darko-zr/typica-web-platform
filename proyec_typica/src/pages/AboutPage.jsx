import CheckerStripe from '../components/CheckerStripe/CheckerStripe.jsx'
import PageBanner from '../components/PageBanner/PageBanner.jsx'
import Photo from '../components/Photo/Photo.jsx'
import PhotoCarousel from '../components/PhotoCarousel/PhotoCarousel.jsx'
import Timeline from '../components/Timeline/Timeline.jsx'
import {
  ABOUT_BANNER,
  ABOUT_HISTORY,
  ABOUT_PURPOSE,
  ABOUT_ROASTERS,
  ABOUT_ROASTERY,
  ABOUT_SPACE,
} from '../data/about.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import './AboutPage.css'

function AboutPage() {
  useDocumentTitle('Nosotros')

  return (
    <article className="about-page" aria-labelledby="nosotros-titulo">
      <PageBanner
        image={ABOUT_BANNER.image}
        title={ABOUT_BANNER.title}
        titleId="nosotros-titulo"
        subtitle={ABOUT_HISTORY.intro}
      />

      {/* Tostadores: texto a la izquierda y foto a la derecha (en móvil, el texto primero) */}
      <section className="about-roasters about-split" aria-labelledby="nosotros-tostadores">
        <div className="about-roasters__text">
          <h2 id="nosotros-tostadores" className="about-roasters__title">
            {ABOUT_ROASTERS.title}
          </h2>
          <CheckerStripe className="about-roasters__checker" />
          <p className="about-roasters__lead text-lead">{ABOUT_ROASTERS.text}</p>
        </div>

        <div className="about-roasters__media">
          <Photo
            image={ABOUT_ROASTERS.image}
            sizes="(min-width: 768px) 50vw, 100vw"
            className="about-roasters__image"
          />
        </div>
      </section>

      {/* Tostaduría: el texto directamente sobre su foto, oscurecida al 50 % */}
      <section className="about-roastery about-photo-band" aria-labelledby="nosotros-tostaduria">
        <Photo image={ABOUT_ROASTERY.image} sizes="100vw" className="about-photo-band__image" />

        <div className="about-roastery__content container">
          <h2 id="nosotros-tostaduria" className="about-photo-band__title">
            {ABOUT_ROASTERY.title}
          </h2>
          {ABOUT_ROASTERY.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 24)} className="about-roastery__text">
              {paragraph}
            </p>
          ))}
        </div>
      </section>

      {/* El espacio: carrusel a la izquierda y texto sobre crema a la derecha
          (en móvil, el carrusel primero) */}
      <section className="about-space about-split" aria-labelledby="nosotros-espacio">
        <PhotoCarousel
          images={ABOUT_SPACE.images}
          label="Fotos del espacio de Typica"
          sizes="(min-width: 768px) 50vw, 100vw"
          className="about-space__carousel"
        />

        <div className="about-space__text">
          <h2 id="nosotros-espacio">{ABOUT_SPACE.title}</h2>
          {ABOUT_SPACE.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 24)}>{paragraph}</p>
          ))}
        </div>
      </section>

      {/* Misión y visión: juntas, lado a lado, sobre una foto oscurecida al 50 % */}
      <section className="about-purpose about-photo-band" aria-label="Misión y visión">
        <Photo image={ABOUT_PURPOSE.image} sizes="100vw" className="about-photo-band__image" />

        <div className="about-purpose__inner container">
          {ABOUT_PURPOSE.items.map((item) => (
            <div key={item.id} className="about-purpose__item">
              <h2 className="about-photo-band__title">{item.title}</h2>
              <p className="about-purpose__text">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="about-history container section" aria-labelledby="nosotros-historia">
        <h2 id="nosotros-historia">{ABOUT_HISTORY.title}</h2>
        <Timeline milestones={ABOUT_HISTORY.milestones} />
      </section>
    </article>
  )
}

export default AboutPage
