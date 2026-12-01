import CheckerStripe from '../CheckerStripe/CheckerStripe.jsx'
import './PageBanner.css'

// Portada común para páginas interiores. La foto es decorativa.
function PageBanner({
  image,
  title,
  subtitle,
  titleId,
  overlay,
  checker = true,
  fallback = null,
  className = '',
}) {
  return (
    <header
      className={`page-banner ${className}`.trim()}
      style={overlay === undefined ? undefined : { '--page-banner-overlay': overlay }}
    >
      <div className="page-banner__panel" aria-hidden={title ? undefined : true}>
        {image ? (
          <img
            src={image.src}
            srcSet={image.srcSet}
            sizes={image.srcSet ? '100vw' : undefined}
            alt=""
            width={image.width}
            height={image.height}
            decoding="async"
            fetchPriority="high"
            className="page-banner__media page-banner__image"
            style={image.position ? { objectPosition: image.position } : undefined}
          />
        ) : fallback && (
          <div className="page-banner__media" aria-hidden="true">{fallback}</div>
        )}

        {title && (
          <div className="page-banner__content container">
            <h1 id={titleId} className="page-banner__title">{title}</h1>
            {subtitle && <p className="page-banner__subtitle text-lead">{subtitle}</p>}
          </div>
        )}
      </div>
      {checker && <CheckerStripe />}
    </header>
  )
}

export default PageBanner
