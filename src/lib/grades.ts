/** Escala de notas chilena (1.0 a 7.0) con exigencia configurable. */
export interface GradeScale {
  exigencia: number // % del puntaje para obtener la nota de aprobación (60)
  min: number // 1.0
  pass: number // 4.0
  max: number // 7.0
}

export const DEFAULT_SCALE: GradeScale = { exigencia: 60, min: 1, pass: 4, max: 7 }

/** Redondeo a 1 decimal, mitad hacia arriba (3,95 → 4,0). */
export function round1(n: number): number {
  return Math.round(n * 10 + 1e-9) / 10
}

/**
 * Convierte un puntaje a nota con la escala de exigencia:
 * 0 pts → mín, exigencia% → aprobación, 100 % → máx. Resultado con 1 decimal.
 */
export function scoreToGrade(points: number, maxPoints: number, scale: GradeScale = DEFAULT_SCALE): number {
  if (maxPoints <= 0) return scale.min
  const pct = Math.min(1, Math.max(0, points / maxPoints))
  const e = scale.exigencia / 100
  const raw = pct < e
    ? scale.min + (scale.pass - scale.min) * (pct / e)
    : scale.pass + (scale.max - scale.pass) * ((pct - e) / (1 - e))
  return round1(raw)
}

export interface Component { code: string; weight: number }

/**
 * Nota final: suma ponderada de las notas parciales (ya redondeadas), redondeada a 1 decimal.
 * Devuelve null si falta alguna nota con ponderación mayor que 0.
 */
export function finalGrade(grades: Record<string, number | null | undefined>, components: Component[]): number | null {
  let sum = 0
  for (const c of components) {
    if (c.weight <= 0) continue
    const g = grades[c.code]
    if (g === null || g === undefined) return null
    sum += g * c.weight
  }
  const totalWeight = components.reduce((n, c) => n + Math.max(0, c.weight), 0)
  return totalWeight > 0 ? round1(sum / totalWeight) : null
}

/** Interpreta una nota escrita a mano ("6,5", "6.5", "65"); null si no es válida. */
export function parseGrade(input: string, scale: GradeScale = DEFAULT_SCALE): number | null {
  const t = input.trim().replace(',', '.')
  if (!t) return null
  let n = Number(t)
  if (Number.isNaN(n)) return null
  if (/^\d{2}$/.test(t) && n >= scale.min * 10 && n <= scale.max * 10) n = n / 10 // "65" → 6.5
  n = round1(n)
  return n >= scale.min && n <= scale.max ? n : null
}

export const formatGrade = (g: number | null | undefined) => (g === null || g === undefined ? '—' : g.toFixed(1).replace('.', ','))
