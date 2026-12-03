import { Home, Maximize, Minimize } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DEFENSE_MS, PHASE_LABEL, TOTAL_MS, elapsedMs, formatDuration, timerPhase } from '../lib/timer'
import { fetchPublicTimer, type PublicTimer } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { useNow } from '../lib/useSessionLive'

/** Mantiene la pantalla encendida mientras el visor está abierto (si el navegador lo permite). */
function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    const acquire = () => nav.wakeLock?.request('screen').then((l) => { lock = l }).catch(() => {})
    acquire()
    const onVisible = () => document.visibilityState === 'visible' && acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => {})
    }
  }, [])
}

function useFullscreen() {
  const [on, setOn] = useState(Boolean(document.fullscreenElement))
  useEffect(() => {
    const h = () => setOn(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
  return { on, toggle }
}

const POLL_MS = 2000

/** Consulta periódicamente el estado público del cronómetro (sin ingreso). */
function usePublicTimer(sessionId: string | undefined) {
  const [timer, setTimer] = useState<PublicTimer | null>(null)
  const [offset, setOffset] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    let firstOffset = true
    const tick = async () => {
      try {
        const r = await fetchPublicTimer(sessionId)
        if (!alive) return
        setTimer(r.timer)
        // El desfase se fija en la primera respuesta para que el reloj no "salte".
        if (r.timer && firstOffset) { setOffset(r.offset); firstOffset = false }
        setError(null)
      } catch (e) {
        if (alive) setError(errorMessage(e))
      } finally {
        if (alive) setLoaded(true)
      }
    }
    void tick()
    const t = setInterval(() => void tick(), POLL_MS)
    return () => { alive = false; clearInterval(t) }
  }, [sessionId])

  return { timer, offset, loaded, error }
}

/**
 * Visor de tiempo de presentación para proyectar ante el grupo. Es público (no requiere RUT).
 * - /sessions/:id/timer → esa sesión
 * - /visor              → la presentación activa en este momento
 */
export function TimerViewerPage() {
  const { id } = useParams()
  const { timer: session, offset, loaded, error } = usePublicTimer(id)
  const now = useNow(offset, 250)
  const fs = useFullscreen()
  useWakeLock()

  const ms = session ? elapsedMs(session, now) : 0
  const phase = timerPhase(ms)
  const started = Boolean(session && (session.timer_running || session.timer_accumulated_ms > 0))
  const pct = Math.min(100, (ms / TOTAL_MS) * 100)
  const digitColor = phase === 'excedido' ? 'text-red-500' : phase === 'demostracion' ? 'text-amber-300' : 'text-white'
  const headerText = session?.project_name
    ?? (!loaded ? 'Cargando…' : error ? 'Sin conexión con el servidor; reintentando…' : id ? 'Sesión no encontrada' : 'No hay una presentación en curso')
  const statusText = !session
    ? (loaded && !id ? 'El cronómetro aparecerá cuando el docente guía inicie una presentación' : '')
    : session.status === 'finalizada' ? 'Presentación finalizada'
    : !started ? 'Esperando inicio de la presentación'
    : session.timer_running ? PHASE_LABEL[phase] : 'En pausa'

  return (
    <div className="fixed inset-0 flex select-none flex-col bg-ink text-white">
      <header className="flex items-center justify-between gap-4 px-6 py-4">
        <div className="min-w-0 truncate text-sm text-white/45 md:text-base">
          {headerText}
        </div>
        <div className="flex shrink-0 gap-2">
          <button onClick={fs.toggle} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/50 transition hover:bg-white/10 hover:text-white">
            {fs.on ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            <span className="hidden sm:inline">{fs.on ? 'Salir de pantalla completa' : 'Pantalla completa'}</span>
          </button>
          <Link to="/" onClick={() => document.fullscreenElement && void document.exitFullscreen()} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/50 transition hover:bg-white/10 hover:text-white">
            <Home className="h-4 w-4" /><span className="hidden sm:inline">Volver al inicio</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4">
        <div
          className={`font-bold leading-none tracking-tight tabular-nums transition-colors ${digitColor}`}
          style={{ fontSize: 'min(30vw, 62vh)' }}
          aria-live="off"
        >
          {formatDuration(ms)}
        </div>
        <div className="mt-[2vh] flex items-center gap-3 text-[min(3.2vw,4vh)] text-white/70">
          {session?.timer_running && <span className="h-[0.6em] w-[0.6em] animate-pulse rounded-full bg-red-500" />}
          {statusText}
        </div>
      </main>

      <footer className="px-6 pb-6">
        <div className="relative h-3 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all duration-500 ${phase === 'excedido' ? 'bg-red-600' : 'bg-linear-to-r from-brand to-magenta'}`}
            style={{ width: `${pct}%` }}
          />
          <div className="absolute top-0 h-full w-1 bg-white/60" style={{ left: `${(DEFENSE_MS / TOTAL_MS) * 100}%` }} />
        </div>
        <div className="relative mt-2 h-5 text-sm text-white/40">
          <span className="absolute left-0">0</span>
          <span className="absolute -translate-x-1/2" style={{ left: `${(DEFENSE_MS / TOTAL_MS) * 100}%` }}>12 min · defensa</span>
          <span className="absolute right-0">20 min · demostración</span>
        </div>
      </footer>
    </div>
  )
}
