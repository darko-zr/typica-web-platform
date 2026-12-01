import { Image, Layers2, Play } from 'lucide-react'
import SocialProfileDetails from '../SocialProfileDetails/SocialProfileDetails.jsx'
import './InstagramGallery.css'

const GRID_SIZE = 6

function InstagramGallery({ profile, details, posts }) {
  const gallery = posts.slice(0, GRID_SIZE)
  const hasPendingImages = gallery.length < GRID_SIZE || gallery.some((post) => !post.image)

  return (
    <div className="instagram-gallery">
      <SocialProfileDetails profile={profile} details={details} />
      {hasPendingImages && (
        <p className="instagram-gallery__pending">Fotos y portadas autorizadas por cargar.</p>
      )}
      <div className="instagram-gallery__grid">
        {gallery.map(({ url, type, image }, index) => (
          <a className="instagram-gallery__post" key={url} href={url} target="_blank" rel="noopener noreferrer">
            {image ? (
              <>
                <img {...image} loading="lazy" decoding="async" />
                {type === 'reel' && <Play className="instagram-gallery__type" aria-hidden="true" />}
                {type === 'carousel' && <Layers2 className="instagram-gallery__type" aria-hidden="true" />}
              </>
            ) : (
              <span className="instagram-gallery__post-link">
                {type === 'reel' ? <Play aria-hidden="true" /> : <Image aria-hidden="true" />}
                {type === 'reel' ? 'Reel' : 'Publicación'}
              </span>
            )}
            <span className="visually-hidden">
              {image && type === 'reel' && ' (reel)'}
              {image && type === 'carousel' && ' (carrusel)'}
              {!image && ` ${index + 1}`}
              {' (abre en Instagram en una pestaña nueva)'}
            </span>
          </a>
        ))}
        {Array.from({ length: GRID_SIZE - gallery.length }, (_, index) => (
          <span className="instagram-gallery__placeholder" aria-hidden="true" key={index} />
        ))}
      </div>
    </div>
  )
}

export default InstagramGallery
