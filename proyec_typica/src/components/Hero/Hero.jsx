import { HERO_VIDEO_PLAYBACK_RATE, HERO_VIDEOS } from '../../data/media.js'
import AmbientVideo from '../AmbientVideo/AmbientVideo.jsx'
import Logo from '../Logo/Logo.jsx'
import ScrollIndicator from '../ScrollIndicator/ScrollIndicator.jsx'
import './Hero.css'

// Portada: video ambiental a pantalla completa con el logotipo blanco centrado.
function Hero() {
  return (
    <section className="hero" aria-label="Portada">
      <AmbientVideo sources={HERO_VIDEOS} playbackRate={HERO_VIDEO_PLAYBACK_RATE} />
      <div className="hero__overlay" aria-hidden="true" />

      <h1 className="hero__title">
        <Logo variant="blanco" className="hero__logo" />
      </h1>

      <ScrollIndicator className="hero__scroll" />
    </section>
  )
}

export default Hero
