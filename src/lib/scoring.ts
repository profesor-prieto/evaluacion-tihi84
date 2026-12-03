import type { Evaluation, Instrument, Level, RubricCriterion, RubricItem, SessionEvaluator, Student } from '../types'
import { LEVELS } from '../types'

export interface ItemResult {
  item: RubricItem
  /** Nivel marcado por cada evaluador (clave: evaluator_id). */
  levels: Record<string, Level | undefined>
  comments: { evaluatorId: string; comment: string }[]
  count: number
  /** Promedio real de los puntos de los evaluadores que valoraron (referencial). */
  avgPoints: number | null
  /** Nivel resultante: el nivel cuyo puntaje está más cerca del promedio (empate → nivel inferior). */
  resultLevel: Level | null
  /** Puntaje asignado: el del nivel resultante. */
  points: number | null
  maxPoints: number
}

export interface CriterionResult {
  criterion: RubricCriterion
  items: ItemResult[]
}

export interface StudentResult {
  student: Student
  criteria: CriterionResult[]
  /** Suma de los puntajes asignados (nivel resultante) por indicador. */
  total: number
  /** Puntaje máximo posible (suma de puntos de "Excelente"). */
  maxTotal: number
  /** Puntaje total de cada evaluador (null si no completó todos los indicadores). */
  evaluatorTotals: Record<string, number | null>
  /** Indicadores valorados por al menos un evaluador / total de indicadores. */
  answered: number
  itemsCount: number
}

export function maxPoints(item: RubricItem): number {
  return Math.max(...LEVELS.map((l) => item.points[l] ?? 0))
}

/**
 * Nivel del indicador cuyo puntaje está más cerca de `avg`.
 * Si dos niveles quedan a la misma distancia, se asigna el de menor puntaje.
 */
export function nearestLevel(item: RubricItem, avg: number): Level {
  let best: Level = LEVELS[0]
  let bestDist = Infinity
  for (const l of LEVELS) {
    const p = item.points[l] ?? 0
    const d = Math.abs(p - avg)
    const tie = Math.abs(d - bestDist) < 1e-9
    if ((d < bestDist && !tie) || (tie && p < (item.points[best] ?? 0))) {
      best = l
      bestDist = Math.min(d, bestDist)
    }
  }
  return best
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function instrumentItems(instrument: Instrument): RubricItem[] {
  return instrument.criteria.flatMap((c) => c.items)
}

/** Construye la rúbrica resultante de UN instrumento para cada estudiante. */
export function buildInstrumentResults(
  instrument: Instrument,
  students: Student[],
  evaluators: SessionEvaluator[],
  evaluations: Evaluation[],
): StudentResult[] {
  const itemIds = new Set(instrumentItems(instrument).map((i) => i.id))
  const evaluatorIds = new Set(evaluators.map((e) => e.id))
  const index = new Map<string, Evaluation>()
  for (const ev of evaluations) {
    if (!itemIds.has(ev.item_id) || !evaluatorIds.has(ev.evaluator_id)) continue
    index.set(`${ev.student_id}|${ev.item_id}|${ev.evaluator_id}`, ev)
  }

  return students.map((student) => {
    const evaluatorTotals: Record<string, number | null> = {}
    for (const e of evaluators) evaluatorTotals[e.id] = 0
    let total = 0
    let maxTotal = 0
    let answered = 0
    let itemsCount = 0

    const criteria = instrument.criteria.map((criterion) => ({
      criterion,
      items: criterion.items.map((item): ItemResult => {
        itemsCount++
        const levels: Record<string, Level | undefined> = {}
        const comments: ItemResult['comments'] = []
        const marked: Level[] = []
        let sum = 0
        for (const e of evaluators) {
          const ev = index.get(`${student.id}|${item.id}|${e.id}`)
          levels[e.id] = ev?.level
          if (ev) {
            marked.push(ev.level)
            const pts = item.points[ev.level] ?? 0
            sum += pts
            if (evaluatorTotals[e.id] !== null) evaluatorTotals[e.id] = (evaluatorTotals[e.id] as number) + pts
            if (ev.comment?.trim()) comments.push({ evaluatorId: e.id, comment: ev.comment.trim() })
          } else {
            evaluatorTotals[e.id] = null
          }
        }
        const avg = marked.length ? sum / marked.length : null
        const resultLevel = avg === null ? null : nearestLevel(item, avg)
        const points = resultLevel === null ? null : (item.points[resultLevel] ?? 0)
        const mx = maxPoints(item)
        if (points !== null) {
          total += points
          answered++
        }
        maxTotal += mx
        return {
          item, levels, comments, count: marked.length,
          avgPoints: avg === null ? null : round2(avg), resultLevel, points, maxPoints: mx,
        }
      }),
    }))

    for (const id of Object.keys(evaluatorTotals)) {
      const v = evaluatorTotals[id]
      if (v !== null) evaluatorTotals[id] = round2(v)
    }

    return { student, criteria, total: round2(total), maxTotal: round2(maxTotal), evaluatorTotals, answered, itemsCount }
  })
}

/** Avance de un evaluador en un instrumento: valoraciones hechas / requeridas. */
export function evaluatorProgress(
  instrument: Instrument,
  students: Student[],
  evaluatorId: string,
  evaluations: Evaluation[],
): { done: number; required: number } {
  const itemIds = new Set(instrumentItems(instrument).map((i) => i.id))
  const studentIds = new Set(students.map((s) => s.id))
  const done = evaluations.filter(
    (e) => e.evaluator_id === evaluatorId && itemIds.has(e.item_id) && studentIds.has(e.student_id),
  ).length
  return { done, required: itemIds.size * students.length }
}
