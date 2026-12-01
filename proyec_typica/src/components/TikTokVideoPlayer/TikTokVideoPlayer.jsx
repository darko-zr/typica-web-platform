import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useInView } from '../../hooks/useInView.js'
import './TikTokVideoPlayer.css'

const TIKTOK_ORIGIN = 'https://www.tiktok.com'
const LOAD_TIMEOUT = 15000
const CONTROLS_DELAY = 2400
const ROTATION_TIME = 10000

function TikTokVideoPlayer({ video, enabled, rotate, autoPlay, onAdvance }) {
  const stage = useRef(null)
  const frame = useRef(null)
  const elapsed = useRef(0)
  const advanced = useRef(false)
  const resume = useRef(true)
  const pausedByHost = useRef(false)
  const playerState = useRef(-1)
  const near = useInView(stage, { rootMargin: '0px 0px 400px', once: true })
  const inView = useInView(stage, { threshold: 0.25 })
  const [initialAutoplay] = useState(autoPlay)
  const [tabVisible, setTabVisible] = useState(() => !document.hidden)
  const [status, setStatus] = useState('loading')
  const [documentLoaded, setDocumentLoaded] = useState(false)
  const [playing, setPlaying] = useState(false)
  const loadVideo = enabled && near
  const canPlay = inView && tabVisible

  function send(type) {
    frame.current?.contentWindow?.postMessage({ type, 'x-tiktok-player': true }, TIKTOK_ORIGIN)
  }

  const advance = useEffectEvent(() => {
    if (advanced.current) return
    advanced.current = true
    onAdvance()
  })

  const receive = useEffectEvent((event) => {
    if (event.origin !== TIKTOK_ORIGIN || event.source !== frame.current?.contentWindow) return
    const message = event.data
    if (message?.['x-tiktok-player'] !== true) return

    if (message.type === 'onPlayerReady') {
      send('mute')
      setStatus('ready')
    }

    if (message.type === 'onStateChange') {
      const state = message.value
      const previous = playerState.current
      playerState.current = state
      setPlaying(state === 1)
      if (state === 1) {
        resume.current = true
        pausedByHost.current = !canPlay
        if (!canPlay) {
          send('pause')
        }
      }
      if (state === 2) {
        if (canPlay && !pausedByHost.current && (previous === 1 || previous === 3)) resume.current = false
        pausedByHost.current = false
      }
      if (state === 0 && canPlay && rotate) advance()
    }

    if (message.type === 'onError' || message.type === 'onPlayerError') {
      setPlaying(false)
      // 3002 solo bloquea el autoplay. El control nativo permite iniciar el video.
      if (message.value?.errorCode === 3002) {
        setStatus((current) => current === 'loading' ? 'loaded' : current)
      } else {
        setStatus('unavailable')
      }
    }
  })

  useEffect(() => {
    if (!loadVideo) return
    const listener = (event) => receive(event)
    window.addEventListener('message', listener)
    return () => window.removeEventListener('message', listener)
  }, [loadVideo])

  useEffect(() => {
    const onVisibilityChange = () => setTabVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  useEffect(() => {
    if (!loadVideo || status !== 'loading') return
    const timeout = window.setTimeout(() => setStatus('unavailable'), LOAD_TIMEOUT)
    return () => window.clearTimeout(timeout)
  }, [loadVideo, status])

  useEffect(() => {
    if (!documentLoaded || status !== 'loading') return
    // Da tiempo al arranque de TikTok y luego permite usar sus controles manuales.
    const timeout = window.setTimeout(() => setStatus('loaded'), CONTROLS_DELAY)
    return () => window.clearTimeout(timeout)
  }, [documentLoaded, status])

  useEffect(() => {
    if (status !== 'ready') return
    if (!canPlay) {
      pausedByHost.current = true
      send('pause')
    } else if (autoPlay && resume.current) {
      send('play')
    }
  }, [autoPlay, canPlay, status])

  useEffect(() => {
    if (status !== 'ready' || !playing || !canPlay || !rotate) return
    const started = performance.now()
    const timer = window.setTimeout(() => advance(), Math.max(0, ROTATION_TIME - elapsed.current))
    return () => {
      window.clearTimeout(timer)
      elapsed.current += performance.now() - started
    }
  }, [canPlay, playing, rotate, status])

  const showPlayer = status === 'ready' || status === 'loaded'
  const unavailable = status === 'unavailable'

  return (
    <div ref={stage} className="tiktok-video-player">
      {!showPlayer && video.poster && <img {...video.poster} alt="" loading="lazy" decoding="async" />}
      {loadVideo && !unavailable && (
        <iframe
          ref={frame}
          src={`${TIKTOK_ORIGIN}/player/v1/${video.id}?autoplay=${Number(initialAutoplay)}&force_muted=1&controls=1&rel=0`}
          title={`TikTok de Typica · ${video.title}`}
          allow="autoplay; fullscreen"
          allowFullScreen
          tabIndex={showPlayer ? undefined : -1}
          aria-hidden={showPlayer ? undefined : true}
          onLoad={() => setDocumentLoaded(true)}
          onError={() => setStatus('unavailable')}
        />
      )}
      {loadVideo && status === 'loading' && (
        <div className="tiktok-video-player__loading" role="status">
          <span className="visually-hidden">Cargando video de TikTok.</span>
        </div>
      )}
      {unavailable && (
        <div className="tiktok-video-player__fallback">
          <p>El video no está disponible aquí.</p>
        </div>
      )}
    </div>
  )
}

export default TikTokVideoPlayer
