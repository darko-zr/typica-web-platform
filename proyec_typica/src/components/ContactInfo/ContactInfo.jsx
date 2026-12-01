import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'

import { CONTACT_INFO, getPhoneUrl, getWhatsAppUrl } from '../../data/contact.js'
import WhatsAppButton from '../WhatsAppButton/WhatsAppButton.jsx'
import './ContactInfo.css'

// Texto que se muestra mientras un dato no está confirmado.
function PendingValue() {
  return <span className="contact-info__pending">Por confirmar</span>
}

// Varios valores (teléfonos, correos), uno debajo del otro.
function ValueList({ values, toHref }) {
  if (!values?.length) return null
  return (
    <ul className="contact-info__values" role="list">
      {values.map((value) => (
        <li key={value}>
          <a href={toHref(value)} className="contact-info__link">{value}</a>
        </li>
      ))}
    </ul>
  )
}

// Columna de información de contacto: título, introducción, datos y botones.
// Los datos salen de src/data/contact.js; si faltan se muestra "Por confirmar".
function ContactInfo({ titleId }) {
  const { phones, whatsapp, emails, hours } = CONTACT_INFO
  const whatsappUrl = getWhatsAppUrl(whatsapp)

  const items = [
    {
      id: 'telefonos',
      label: phones?.length > 1 ? 'Teléfonos' : 'Teléfono',
      Icon: Phone,
      value: <ValueList values={phones} toHref={getPhoneUrl} />,
      hasValue: phones?.length > 0,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      Icon: MessageCircle,
      value: whatsappUrl && (
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="contact-info__link">
          {whatsapp}
          <span className="visually-hidden"> (se abre en otra pestaña)</span>
        </a>
      ),
      hasValue: Boolean(whatsappUrl),
    },
    {
      id: 'correos',
      label: emails?.length > 1 ? 'Correos electrónicos' : 'Correo electrónico',
      Icon: Mail,
      value: <ValueList values={emails} toHref={(email) => `mailto:${email}`} />,
      hasValue: emails?.length > 0,
    },
    {
      id: 'horario',
      label: 'Horario de atención',
      Icon: Clock,
      value: hours,
      hasValue: Boolean(hours),
    },
  ]

  return (
    <div className="contact-info">
      <div className="contact-info__header">
        <h2 id={titleId} className="contact-info__title">
          Un café y una charla
        </h2>
      </div>

      <p className="contact-info__intro">
        ¿Tienes alguna consulta, sugerencia o quieres organizar un evento? Nos encantaría
        saber de ti.
      </p>

      <ul className="contact-info__list">
        {items.map(({ id, label, Icon, value, hasValue }) => (
          <li key={id} className="contact-info__item">
            <span className="contact-info__icon">
              <Icon aria-hidden="true" />
            </span>
            <span className="contact-info__text">
              <span className="contact-info__label">{label}</span>
              <span className="contact-info__value">{hasValue ? value : <PendingValue />}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="contact-info__actions">
        <WhatsAppButton
          url={whatsappUrl}
          label="Escríbenos por WhatsApp"
          className="contact-info__whatsapp"
        />

        <Link to="/sucursales" className="button button--primary">
          <MapPin aria-hidden="true" />
          Ver nuestras sucursales
        </Link>
      </div>
    </div>
  )
}

export default ContactInfo
