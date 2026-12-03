import { Pause, Play, RotateCcw, Timer as TimerIcon } from 'lucide-react'
import { useState } from 'react'
import { timerAction } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { DEFENSE_MS, TOTAL_MS, PHASE_LABEL, elapsedMs, formatDuration, timerPhase } from '../lib/timer'
import { useNow } from '../lib/useSessionLive'
import type { Session } from '../types'

interface Props {
  session: Session
  clockOffset: number
  canControl: boolean
  onChange?: (s: Session) => void
}

/** Cronómetro de la presentación: lo controla el docente guía y lo ve toda la comisión. */
export function SharedTimer({ session, clockOffset, canControl, onChange }: Props) {
  const now = useNow(clockOffset)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ms = elapsedMs(session, now)
  const phase = timerPhase(ms)
  const pct = Math.min(100, (ms / TOTAL_MS) * 100)
  const started = session.timer_running || session.timer_accumulated_ms > 0

  async function act(a: 'start' | 'pause' | 'reset') {
    if (a === 'reset' && !confirm('¿Reiniciar el cronómetro a 00:00?')) return
    setBusy(true)
    setError(null)
    try {
      onChange?.(await timerAction(session.id, a))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const color = phase === 'excedido' ? 'text-red-400' : phase === 'demostracion' ? 'text-amber-300' : 'text-white'

  return (
    <section className="no-print rounded-[15px] bg-ink p-5 text-white shadow-[0_8px_16px_rgba(0,0,0,0.15)]">
      <div className="flex items-center justify-between">
        <span className="eyebrow flex items-center gap-1.5 text-white/60"><TimerIcon className="h-3.5 w-3.5" />Tiempo de presentación</span>
        {session.timer_running && <span className="flex items-center gap-1.5 text-[11px] font-bold text-red-400"><span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />EN VIVO</span>}
        {started && !session.timer_running && <span className="pill bg-white/10 text-white/80">En pausa</span>}
      </div>
      <div className={`mt-2 font-mono text-5xl font-bold tabular-nums tracking-tight ${color}`} aria-live="polite">{formatDuration(ms)}</div>
      <div className="mt-1 text-sm text-white/70">{!started ? 'Esperando que el docente guía inicie la presentación' : PHASE_LABEL[phase]}</div>

      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-white/15">
        <div className={`h-full rounded-full transition-all ${phase === 'excedido' ? 'bg-red-500' : 'bg-linear-to-r from-brand to-magenta'}`} style={{ width: `${pct}%` }} />
        <div className="absolute top-0 h-full w-0.5 bg-white/70" style={{ left: `${(DEFENSE_MS / TOTAL_MS) * 100}%` }} title="12 min" />
      </div>
      <div className="relative mt-1 h-4 text-[11px] text-white/50">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${(DEFENSE_MS / TOTAL_MS) * 100}%` }}>12 min</span>
        <span className="absolute right-0">20 min</span>
      </div>

      {canControl && (
        <div className="mt-4 flex gap-2">
          {session.timer_running ? (
            <button className="btn-light flex-1" disabled={busy} onClick={() => void act('pause')}><Pause className="h-4 w-4" />Pausar</button>
          ) : (
            <button className="btn-primary flex-1" disabled={busy} onClick={() => void act('start')}><Play className="h-4 w-4" />{started ? 'Reanudar' : 'Iniciar presentación'}</button>
          )}
          {started && <button className="btn border border-white/25 text-white hover:bg-white/10" disabled={busy} onClick={() => void act('reset')} title="Reiniciar"><RotateCcw className="h-4 w-4" /></button>}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </section>
  )
}
