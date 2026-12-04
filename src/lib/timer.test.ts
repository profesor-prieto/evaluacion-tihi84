import { describe, expect, it } from 'vitest'
import { elapsedMs, formatDuration, formatMinutes, sessionWindow, timerPhase } from './timer'

describe('timer', () => {
  const start = '2026-11-25T15:00:00.000Z'
  it('detenido devuelve lo acumulado', () => {
    expect(elapsedMs({ timer_running: false, timer_started_at: null, timer_accumulated_ms: 5000 }, 0)).toBe(5000)
  })
  it('corriendo suma desde el inicio', () => {
    const now = Date.parse(start) + 90_000
    expect(elapsedMs({ timer_running: true, timer_started_at: start, timer_accumulated_ms: 10_000 }, now)).toBe(100_000)
  })
  it('no retrocede si el reloj del cliente va atrasado', () => {
    expect(elapsedMs({ timer_running: true, timer_started_at: start, timer_accumulated_ms: 0 }, Date.parse(start) - 5000)).toBe(0)
  })
  it('formatea mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00')
    expect(formatDuration(754_999)).toBe('12:34')
    expect(formatDuration(25 * 60_000)).toBe('25:00')
  })
  it('determina la fase', () => {
    expect(timerPhase(11 * 60_000)).toBe('defensa')
    expect(timerPhase(12 * 60_000)).toBe('demostracion')
    expect(timerPhase(20 * 60_000)).toBe('excedido')
  })
})

describe('sessionWindow (bloque de 45 min)', () => {
  const start = '2026-12-11T16:40:00.000Z'
  const at = (min: number) => Date.parse(start) + min * 60_000
  it('antes del inicio indica cuánto falta para comenzar', () => {
    const w = sessionWindow(start, 45, at(-12))
    expect(w.state).toBe('antes')
    expect(w.minutesLeft).toBe(12)
    expect(w.end.toISOString()).toBe('2026-12-11T17:25:00.000Z')
  })
  it('durante el bloque indica los minutos restantes (redondeando hacia arriba)', () => {
    expect(sessionWindow(start, 45, at(0)).minutesLeft).toBe(45)
    const w = sessionWindow(start, 45, at(13.5))
    expect(w.state).toBe('en_curso')
    expect(w.minutesLeft).toBe(32)
    expect(w.progress).toBeCloseTo(0.3)
  })
  it('después del bloque indica hace cuánto terminó', () => {
    const w = sessionWindow(start, 45, at(50))
    expect(w.state).toBe('terminada')
    expect(w.minutesOver).toBe(5)
    expect(w.progress).toBe(1)
  })
  it('formatea minutos', () => {
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(65)).toBe('1 h 5 min')
    expect(formatMinutes(120)).toBe('2 h')
  })
})
