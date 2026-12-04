import { CalendarClock } from 'lucide-react'
import { formatMinutes, sessionWindow } from '../lib/timer'
import { useNow } from '../lib/useSessionLive'
import { useSessionMinutes } from '../lib/useSessionMinutes'

const hm = new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit' })
const dayFmt = new Intl.DateTimeFormat('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })

/**
 * Minutos que quedan del bloque horario de la sesión (fecha/hora programada + duración configurada).
 * Solo para la comisión: no se muestra en el visor público.
 */
export function SessionClock({ presentedAt, clockOffset = 0, compact = false }: { presentedAt: string; clockOffset?: number; compact?: boolean }) {
  const minutes = useSessionMinutes()
  const now = useNow(clockOffset, 15_000)
  const w = sessionWindow(presentedAt, minutes, now)
  const range = `${hm.format(w.start)} – ${hm.format(w.end)}`
  const low = w.state === 'en_curso' && w.minutesLeft <= 5

  const sameDay = (d: Date) => new Date(now).toDateString() === d.toDateString()
  const when = (d: Date) => (sameDay(d) ? `hoy a las ${hm.format(d)}` : `el ${dayFmt.format(d)}, ${hm.format(d)}`)
  const headline =
    w.state === 'antes'
      ? w.minutesLeft <= 120 ? `Comienza en ${formatMinutes(w.minutesLeft)}` : sameDay(w.start) ? `Comienza ${when(w.start)}` : `Programada para ${when(w.start)}`
      : w.state === 'en_curso' ? `Quedan ${formatMinutes(w.minutesLeft)}`
      : w.minutesOver <= 120 ? (w.minutesOver > 0 ? `Terminó hace ${formatMinutes(w.minutesOver)}` : 'Bloque terminado') : `Terminó ${when(w.end)}`

  if (compact) {
    const near = w.state === 'en_curso' || (w.state === 'antes' ? w.minutesLeft <= 120 : w.minutesOver <= 120)
    if (!near) return null
    return (
      <span className={`pill ${w.state === 'en_curso' ? (low ? 'bg-brand-soft text-brand' : 'bg-amber-100 text-amber-800') : 'bg-slate-100 text-slate-600'}`} title={`Bloque ${range} (${minutes} min)`}>
        <CalendarClock className="h-3.5 w-3.5" />{headline}
      </span>
    )
  }

  return (
    <section className="card no-print">
      <span className="eyebrow flex items-center gap-1.5 text-slate-500"><CalendarClock className="h-3.5 w-3.5" />Tiempo de la sesión</span>
      <div className={`mt-1 text-2xl font-bold leading-tight ${low ? 'text-brand' : w.state === 'terminada' ? 'text-slate-500' : 'text-ink'}`}>{headline}</div>
      <div className="mt-0.5 text-xs text-slate-500">Bloque {range} · {minutes} min</div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full transition-all ${low || w.state === 'terminada' ? 'bg-brand' : 'bg-amber-500'}`} style={{ width: `${Math.round(w.progress * 100)}%` }} />
      </div>
    </section>
  )
}
