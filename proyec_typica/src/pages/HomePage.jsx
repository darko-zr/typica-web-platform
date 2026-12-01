import Hero from '../components/Hero/Hero.jsx'
import IdentityGallery from '../components/IdentityGallery/IdentityGallery.jsx'
import InfoGrid from '../components/InfoGrid/InfoGrid.jsx'
import MenuIntro from '../components/MenuIntro/MenuIntro.jsx'
import SocialFeedSection from '../components/SocialFeedSection/SocialFeedSection.jsx'
import StorySection from '../components/StorySection/StorySection.jsx'

// Página de inicio: portada, "Nuestra historia", galería,
// "Nuestro menú", cuadrícula informativa y redes sociales ("Más allá de la taza").
function HomePage() {
  return (
    <>
      <Hero />
      <StorySection />
      <IdentityGallery />
      <MenuIntro />
      <InfoGrid />
      <SocialFeedSection />
    </>
  )
}

export default HomePage
