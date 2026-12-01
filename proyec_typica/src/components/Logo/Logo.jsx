import { LOGOS } from '../../data/media.js'

// Logotipo original de Typica. variant: 'negro' | 'blanco'.
function Logo({ variant = 'negro', className = '', loading = 'eager' }) {
  const logo = LOGOS[variant]

  return (
    <img
      src={logo.src}
      alt="Typica Café Tostaduría"
      width={logo.width}
      height={logo.height}
      loading={loading}
      decoding="async"
      className={`logo ${className}`.trim()}
    />
  )
}

export default Logo
