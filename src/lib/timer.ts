import type { Session } from '../types'

export const DEFENSE_MS = 12 * 60_000
export const DEMO_MS = 8 * 60_000
export const TOTAL_MS = DEFENSE_MS + DEMO_MS

type TimerState = Pick<Session, 'timer_running' | 'timer_started_at' | 'timer_accumulated_ms'>

/** Tiempo transcurrido según el estado guardado y la hora del servidor estimada. */
export function elapsedMs(state: TimerState, serverNowMs: number): number {
  const acc = Number(state.timer_accumulated_ms) || 0
  if (!state.timer_running || !state.timer_started_at) return acc
  return acc + Math.max(0, serverNowMs - Date.parse(state.timer_started_at))
}

export function formatDuration(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export type TimerPhase = 'defensa' | 'demostracion' | 'excedido'

export function timerPhase(ms: number): TimerPhase {
  if (ms < DEFENSE_MS) return 'defensa'
  if (ms < TOTAL_MS) return 'demostracion'
  return 'excedido'
}

export const PHASE_LABEL: Record<TimerPhase, string> = {
  defensa: 'Defensa teórica (sugerido hasta 12 min)',
  demostracion: 'Demostración práctica (sugerido hasta 8 min)',
  excedido: 'Tiempo referencial de 20 min excedido',
}

// ---------------------------------------------------------------------
// Bloque horario de la sesión (fecha/hora programada + duración)
// ---------------------------------------------------------------------

export type SessionWindowState = 'antes' | 'en_curso' | 'terminada'

export interface SessionWindow {
  state: SessionWindowState
  start: Date
  end: Date
  /** Minutos que faltan para el inicio (antes) o para el término (en curso); 0 si terminó. */
  minutesLeft: number
  /** Minutos desde el término (solo si terminó). */
  minutesOver: number
  /** Fracción transcurrida del bloque (0 a 1). */
  progress: number
}

export function sessionWindow(presentedAt: string, durationMin: number, nowMs: number): SessionWindow {
  const start = new Date(presentedAt)
  const end = new Date(start.getTime() + durationMin * 60_000)
  const s = start.getTime()
  const e = end.getTime()
  if (nowMs < s) {
    return { state: 'antes', start, end, minutesLeft: Math.ceil((s - nowMs) / 60_000), minutesOver: 0, progress: 0 }
  }
  if (nowMs < e) {
    return { state: 'en_curso', start, end, minutesLeft: Math.ceil((e - nowMs) / 60_000), minutesOver: 0, progress: (nowMs - s) / (e - s) }
  }
  return { state: 'terminada', start, end, minutesLeft: 0, minutesOver: Math.floor((nowMs - e) / 60_000), progress: 1 }
}

/** "1 h 5 min", "45 min" */
export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}
