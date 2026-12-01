import { ChevronDown, Send } from 'lucide-react'
import { useState } from 'react'

import { TEMPORARY_BRANCH } from '../../data/branches.js'
import { CONTACT_REASONS } from '../../data/contact.js'
import { useAsyncData } from '../../hooks/useAsyncData.js'
import { getContactBranches, peekContactBranches } from '../../services/locationsService.js'
import './ContactForm.css'

// Valores iniciales. Los nombres coinciden con los atributos `name` de los campos
// y son los que se enviarán al backend cuando exista.
const INITIAL_VALUES = {
  name: '',
  email: '',
  phone: '',
  branch: '',
  reason: '',
  message: '',
}

// Formulario de contacto — SOLO DEMOSTRACIÓN DE FRONTEND.
// Los campos funcionan con normalidad, pero "Enviar mensaje" no hace nada:
// no envía correos ni WhatsApp, no llama a ninguna API, no guarda datos,
// no recarga la página y no muestra confirmaciones.
function ContactForm({ titleId }) {
  const [values, setValues] = useState(INITIAL_VALUES)
  const { status, data } = useAsyncData(getContactBranches, peekContactBranches)
  const branches = data?.length > 0 ? data : [TEMPORARY_BRANCH]

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  const handleSubmit = (event) => {
    // Evita la recarga de la página. Para activar el envío real: validar
    // `values` y llamar aquí a un servicio (ej. src/services/contactService.js).
    event.preventDefault()
  }

  return (
    <div className="contact-form">
      <h2 id={titleId} className="contact-form__title">
        Envíanos un mensaje
      </h2>

      <form className="contact-form__form" onSubmit={handleSubmit} noValidate>
        <div className="contact-form__row">
          <div className="contact-form__field">
            <label htmlFor="contacto-nombre" className="contact-form__label">
              Nombre y apellidos
            </label>
            <input
              id="contacto-nombre"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={values.name}
              onChange={handleChange}
              className="contact-form__control"
            />
          </div>

          <div className="contact-form__field">
            <label htmlFor="contacto-correo" className="contact-form__label">
              Correo electrónico
            </label>
            <input
              id="contacto-correo"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={values.email}
              onChange={handleChange}
              className="contact-form__control"
            />
          </div>
        </div>

        <div className="contact-form__row">
          <div className="contact-form__field">
            <label htmlFor="contacto-telefono" className="contact-form__label">
              Teléfono o celular <span className="contact-form__optional">(opcional)</span>
            </label>
            <input
              id="contacto-telefono"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={values.phone}
              onChange={handleChange}
              className="contact-form__control"
            />
          </div>

          <div className="contact-form__field">
            <label htmlFor="contacto-sucursal" className="contact-form__label">
              Sucursal de preferencia
            </label>
            <div className="contact-form__select">
              <select
                id="contacto-sucursal"
                name="branch"
                value={values.branch}
                onChange={handleChange}
                disabled={status === 'loading'}
                className="contact-form__control"
              >
                <option value="">{status === 'loading' ? 'Cargando sucursales…' : 'Selecciona una sucursal'}</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="contact-form__select-icon" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="contact-form__field">
          <label htmlFor="contacto-motivo" className="contact-form__label">
            Motivo de contacto
          </label>
          <div className="contact-form__select">
            <select
              id="contacto-motivo"
              name="reason"
              required
              value={values.reason}
              onChange={handleChange}
              className="contact-form__control"
            >
              <option value="">Selecciona un motivo</option>
              {CONTACT_REASONS.map((reason) => (
                <option key={reason.value} value={reason.value}>
                  {reason.label}
                </option>
              ))}
            </select>
            <ChevronDown className="contact-form__select-icon" aria-hidden="true" />
          </div>
        </div>

        <div className="contact-form__field">
          <label htmlFor="contacto-mensaje" className="contact-form__label">
            Mensaje
          </label>
          <textarea
            id="contacto-mensaje"
            name="message"
            rows={6}
            required
            value={values.message}
            onChange={handleChange}
            className="contact-form__control contact-form__control--textarea"
          />
        </div>

        <div className="contact-form__footer">
          <button type="submit" className="button button--primary contact-form__submit">
            <Send aria-hidden="true" />
            Enviar mensaje
          </button>
        </div>
      </form>
    </div>
  )
}

export default ContactForm
