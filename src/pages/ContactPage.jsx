import ContactForm from '../components/ContactForm/ContactForm.jsx'
import ContactInfo from '../components/ContactInfo/ContactInfo.jsx'
import PageBanner from '../components/PageBanner/PageBanner.jsx'
import SocialLinks from '../components/SocialLinks/SocialLinks.jsx'
import { PAGE_BANNERS } from '../data/media.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import './ContactPage.css'

// Página /contacto: banner, información de contacto + formulario (dos columnas
// en escritorio, apilados en móvil) y redes sociales. El pie de página lo
// pone MainLayout.
function ContactPage() {
  useDocumentTitle('Contacto')

  return (
    <article className="contact-page" aria-labelledby="contacto-titulo">
      <PageBanner
        image={PAGE_BANNERS.contacto}
        title="¡Hablemos!"
        subtitle="Siempre hay tiempo para un café y una buena conversación"
        titleId="contacto-titulo"
      />

      <div className="contact-page__main container section">
        <section className="contact-page__column" aria-labelledby="contacto-info-titulo">
          <ContactInfo titleId="contacto-info-titulo" />
        </section>

        <section className="contact-page__column" aria-labelledby="contacto-form-titulo">
          <ContactForm titleId="contacto-form-titulo" />
        </section>
      </div>

      <SocialLinks />
    </article>
  )
}

export default ContactPage
