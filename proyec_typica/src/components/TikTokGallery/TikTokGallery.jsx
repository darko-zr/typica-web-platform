import { useCallback, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'
import SocialProfileDetails from '../SocialProfileDetails/SocialProfileDetails.jsx'
import TikTokVideoPlayer from '../TikTokVideoPlayer/TikTokVideoPlayer.jsx'
import './TikTokGallery.css'

function TikTokGallery({ profile, details, videos, enabled }) {
  const [index, setIndex] = useState(0)
  const [rotationPreference, setRotationPreference] = useState(null)
  const reducedMotion = usePrefersReducedMotion()
  const canRotate = videos.length > 1
  const rotate = canRotate && (rotationPreference ?? !reducedMotion)
  const selected = videos[index]
  const next = useCallback(() => {
    setIndex((current) => (current + 1) % videos.length)
  }, [videos.length])

  return (
    <div className="tiktok-gallery">
      <SocialProfileDetails profile={profile} details={details} />
      {!selected && <p className="tiktok-gallery__pending">Videos autorizados por cargar.</p>}
      <div className="tiktok-gallery__stage">
        {selected ? (
          <TikTokVideoPlayer
            key={selected.id}
            video={selected}
            enabled={enabled}
            rotate={rotate}
            autoPlay={!reducedMotion}
            onAdvance={next}
          />
        ) : (
          <div className="tiktok-gallery__empty" aria-hidden="true" />
        )}

        {(!selected || canRotate) && (
          <div className="tiktok-gallery__thumbs">
            {selected ? Array.from({ length: Math.min(2, videos.length - 1) }, (_, slot) => {
              const position = (index + slot + 1) % videos.length
              const video = videos[position]

              return (
                <button
                  type="button"
                  key={slot}
                  className={`tiktok-gallery__thumb${video.poster ? '' : ' tiktok-gallery__thumb--text'}`}
                  aria-label={`Seleccionar video · ${video.title}`}
                  onClick={() => setIndex(position)}
                >
                  {video.poster ? (
                    <img {...video.poster} alt="" loading="lazy" decoding="async" />
                  ) : (
                    <span className="tiktok-gallery__thumb-label">Video {position + 1}</span>
                  )}
                  <span className="tiktok-gallery__play"><Play size={14} aria-hidden="true" /></span>
                </button>
              )
            }) : (
              <>
                <span className="tiktok-gallery__placeholder" aria-hidden="true" />
                <span className="tiktok-gallery__placeholder" aria-hidden="true" />
              </>
            )}
          </div>
        )}
      </div>
      {selected && <span className="visually-hidden" role="status">Video seleccionado · {selected.title}</span>}

      {canRotate && (
        <div className="tiktok-gallery__controls" role="group" aria-label="Navegación de videos">
          <button
            className="tiktok-gallery__control"
            type="button"
            aria-label="Video anterior"
            onClick={() => setIndex((current) => (current + videos.length - 1) % videos.length)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <div className="tiktok-gallery__positions">
            {videos.map((video, position) => (
              <button
                className="tiktok-gallery__position"
                key={video.id}
                type="button"
                aria-label={`Video ${position + 1} de ${videos.length} · ${video.title}`}
                aria-current={position === index ? 'true' : undefined}
                onClick={() => setIndex(position)}
              />
            ))}
          </div>
          <button className="tiktok-gallery__control" type="button" aria-label="Video siguiente" onClick={next}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <button
            className="tiktok-gallery__control"
            type="button"
            aria-label={rotate ? 'Pausar rotación automática' : 'Activar rotación automática'}
            onClick={() => setRotationPreference(!rotate)}
          >
            {rotate ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </button>
        </div>
      )}
      {selected && (
        <a className="tiktok-gallery__original" href={selected.url} target="_blank" rel="noopener noreferrer">
          Ver video original <ArrowUpRight size={16} aria-hidden="true" />
          <span className="visually-hidden"> (abre en TikTok en una pestaña nueva)</span>
        </a>
      )}
    </div>
  )
}

export default TikTokGallery
