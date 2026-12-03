import type { Session, SessionEvaluator } from '../types'

/** Director(es) de Carrera: se definen en la comisión evaluadora (rol "director"). */
export function directorNames(session: Session, evaluators: SessionEvaluator[]): string {
  const names = evaluators.filter((e) => e.role === 'director').map((e) => e.teacher?.full_name).filter(Boolean)
  return names.join(', ') || session.director_name || '—'
}
