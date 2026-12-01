import './SocialFeedSection.css'

// Redes sociales de inicio ("Más allá de la taza").
// Los recuadros de Instagram y TikTok quedan vacíos a propósito: su contenido
// se definirá más adelante. Mientras tanto son bajos, para no dejar grandes huecos.
// (Los componentes anteriores, como InstagramGallery o TikTokGallery, siguen
// en src/components/ por si se reutilizan.)
const PROFILE_BOXES = ['instagram', 'tiktok']

function SocialFeedSection() {
  return (
    <section className="social-feed section" aria-labelledby="redes-inicio-titulo">
      <div className="social-feed__inner container">
        <header className="social-feed__header">
          <h2 id="redes-inicio-titulo" className="social-feed__title">Más allá de la taza</h2>
          <p className="social-feed__subtitle">Café, historias y momentos que compartimos cada día</p>
        </header>

        <div className="social-feed__profiles">
          {PROFILE_BOXES.map((network) => (
            <div
              key={network}
              className={`social-feed__profile social-feed__profile--${network}`}
            >
              <div className="social-feed__profile-header" />
              <div className="social-feed__profile-content" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default SocialFeedSection
