import { useEffect, useRef, useState } from 'react'
import SocialIcon from '../SocialIcon/SocialIcon.jsx'
import './SocialProfileEmbed.css'

const EMBED_TIMEOUT = 18000
const embedScripts = new Map()

function loadEmbedScript(url) {
  if (embedScripts.has(url)) return embedScripts.get(url)

  const script = document.createElement('script')
  script.src = url
  script.async = true

  const request = new Promise((resolve, reject) => {
    script.onload = resolve
    script.onerror = () => {
      embedScripts.delete(url)
      script.remove()
      reject(new Error('No se pudo cargar el script del perfil'))
    }
    document.head.append(script)
  })
  embedScripts.set(url, request)
  return request
}

function createProfileMarkup(network, profile) {
  const quote = document.createElement('blockquote')
  const link = document.createElement('a')
  link.href = profile.url
  link.textContent = profile.username
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.tabIndex = -1

  if (network === 'instagram') {
    quote.className = 'instagram-media'
    quote.dataset.instgrmPermalink = profile.url
    quote.append(link)
  } else {
    quote.className = 'tiktok-embed'
    quote.cite = profile.url
    quote.dataset.uniqueId = profile.username.slice(1)
    quote.dataset.embedType = 'creator'
    const section = document.createElement('section')
    section.append(link)
    quote.append(section)
  }
  return quote
}

async function renderProfile(network, profile, quote) {
  const sdk = window.tiktokEmbed
  if (network === 'tiktok' && sdk?.isEventsInit && typeof sdk.lib?.render === 'function') {
    // La biblioteca inicializada por embed.js vuelve a leer el blockquote.
    return sdk.lib.render([quote])
  }

  await loadEmbedScript(new URL('/embed.js', profile.url).href)
  if (network === 'instagram' && quote.isConnected) window.instgrm?.Embeds?.process()
}

function SocialProfileEmbed({ network, profile, enabled }) {
  const mountRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const isInstagram = network === 'instagram'

  useEffect(() => {
    if (!enabled) return

    const mount = mountRef.current
    const quote = createProfileMarkup(network, profile)
    let active = true
    const timeout = window.setTimeout(() => setStatus('unavailable'), EMBED_TIMEOUT)

    const observer = new MutationObserver(() => {
      const frame = mount.querySelector('iframe')
      if (!frame) return

      // Espera la altura que informa el widget, no la altura predeterminada del iframe.
      const height = Number.parseFloat(network === 'instagram' ? frame.height : frame.style.height)
      if (!(height > 100)) return

      frame.title = `Perfil de Typica Café Tostaduría en ${profile.label}`
      window.clearTimeout(timeout)
      observer.disconnect()
      setStatus('ready')
    })

    observer.observe(mount, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['height', 'style'],
    })
    // Los scripts administran este nodo y pueden reemplazar el blockquote.
    mount.append(quote)
    renderProfile(network, profile, quote).catch(() => {
      if (!active) return
      window.clearTimeout(timeout)
      setStatus('unavailable')
    })

    return () => {
      active = false
      window.clearTimeout(timeout)
      observer.disconnect()
      mount.replaceChildren()
    }
  }, [enabled, network, profile])

  return (
    <div className={`social-profile-embed social-profile-embed--${network} social-profile-embed--${status}`}>
      <div className="social-profile-embed__viewport">
        <div ref={mountRef} className="social-profile-embed__mount" inert={status !== 'ready'} />
        {status === 'loading' && (
          <>
            <span className="visually-hidden" role="status">Preparando la vista de {profile.label}.</span>
            <div className="social-profile-embed__skeleton" aria-hidden="true">
              <div className="social-profile-embed__skeleton-header">
                <span className="social-profile-embed__avatar" />
                <div className="social-profile-embed__lines">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
              <div className="social-profile-embed__tiles">
                {Array.from({ length: isInstagram ? 6 : 3 }, (_, index) => <span key={index} />)}
              </div>
            </div>
          </>
        )}
        {status === 'unavailable' && (
          <div className="social-profile-embed__fallback" role="status">
            <span className="social-profile-embed__stamp"><SocialIcon name={network} /></span>
            <p>La vista previa de {profile.label} no está disponible por ahora.</p>
            <p>Podés visitar el perfil con el botón de abajo.</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default SocialProfileEmbed
