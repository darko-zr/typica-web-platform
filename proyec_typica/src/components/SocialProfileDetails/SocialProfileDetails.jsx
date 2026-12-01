import Logo from '../Logo/Logo.jsx'
import './SocialProfileDetails.css'

const formatCount = new Intl.NumberFormat('es-BO')
const formatDate = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeZone: 'UTC' })

function SocialProfileDetails({ profile, details }) {
  const { avatar, bio, name, stats, updatedAt } = details
  const date = updatedAt ? new Date(updatedAt) : null

  return (
    <div className="social-profile-details">
      <div className="social-profile-details__identity">
        <div className="social-profile-details__avatar">
          {avatar ? (
            <img {...avatar} alt={avatar.alt ?? ''} loading="lazy" decoding="async" />
          ) : (
            <Logo loading="lazy" />
          )}
        </div>
        <div>
          <a
            className="social-profile-details__handle"
            href={profile.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {profile.username}
            <span className="visually-hidden"> (abre el perfil en una pestaña nueva)</span>
          </a>
          <p className="social-profile-details__name">{name}</p>
          {bio && <p className="social-profile-details__bio">{bio}</p>}
        </div>
      </div>
      {stats.length > 0 && (
        <>
          <dl className="social-profile-details__stats">
            {stats.map(({ label, value }) => (
              <div className="social-profile-details__stat" key={label}>
                <dt>{label}</dt>
                <dd>{formatCount.format(value)}</dd>
              </div>
            ))}
          </dl>
          {date && (
            <p className="social-profile-details__date">
              Datos del <time dateTime={updatedAt}>{formatDate.format(date)}</time>
            </p>
          )}
        </>
      )}
    </div>
  )
}

export default SocialProfileDetails
