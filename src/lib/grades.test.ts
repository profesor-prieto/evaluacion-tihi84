import { describe, expect, it } from 'vitest'
import { finalGrade, formatGrade, parseGrade, round1, scoreToGrade } from './grades'

describe('scoreToGrade (exigencia 60 %)', () => {
  it('respeta los puntos de anclaje', () => {
    expect(scoreToGrade(0, 60)).toBe(1.0)
    expect(scoreToGrade(36, 60)).toBe(4.0) // 60 %
    expect(scoreToGrade(60, 60)).toBe(7.0)
  })
  it('interpola en cada tramo y redondea a 1 decimal', () => {
    expect(scoreToGrade(18, 60)).toBe(2.5) // 30 % → 1 + 3·0,5
    expect(scoreToGrade(48, 60)).toBe(5.5) // 80 % → 4 + 3·0,5
    expect(scoreToGrade(47, 60)).toBe(5.4) // 5,375 → 5,4
    expect(scoreToGrade(35, 60)).toBe(3.9) // 3,9166 → 3,9
  })
  it('no sale del rango', () => {
    expect(scoreToGrade(70, 60)).toBe(7.0)
    expect(scoreToGrade(-5, 60)).toBe(1.0)
  })
})

describe('round1', () => {
  it('redondea la mitad hacia arriba', () => {
    expect(round1(3.95)).toBe(4.0)
    expect(round1(5.25)).toBe(5.3)
    expect(round1(5.24)).toBe(5.2)
  })
})

describe('finalGrade', () => {
  const comps = [
    { code: 'ES1', weight: 15 }, { code: 'ES2', weight: 25 },
    { code: 'ES3', weight: 25 }, { code: 'ES4', weight: 35 },
  ]
  it('pondera las notas parciales', () => {
    // 6,6·0,15 + 6,5·0,25 + 5,5·0,25 + 6,0·0,35 = 0,99 + 1,625 + 1,375 + 2,1 = 6,09 → 6,1
    expect(finalGrade({ ES1: 6.6, ES2: 6.5, ES3: 5.5, ES4: 6.0 }, comps)).toBe(6.1)
  })
  it('queda pendiente si falta una nota', () => {
    expect(finalGrade({ ES1: 6.6, ES2: 6.5, ES3: null, ES4: 6.0 }, comps)).toBeNull()
  })
  it('normaliza si las ponderaciones no suman 100', () => {
    expect(finalGrade({ A: 4, B: 6 }, [{ code: 'A', weight: 1 }, { code: 'B', weight: 1 }])).toBe(5.0)
  })
})

describe('parseGrade / formatGrade', () => {
  it('acepta coma, punto y formato sin separador', () => {
    expect(parseGrade('6,5')).toBe(6.5)
    expect(parseGrade('6.5')).toBe(6.5)
    expect(parseGrade('65')).toBe(6.5)
    expect(parseGrade('7')).toBe(7.0)
  })
  it('rechaza valores fuera de rango o inválidos', () => {
    expect(parseGrade('0,5')).toBeNull()
    expect(parseGrade('7,1')).toBeNull()
    expect(parseGrade('abc')).toBeNull()
    expect(parseGrade('')).toBeNull()
  })
  it('formatea con coma y 1 decimal', () => {
    expect(formatGrade(4)).toBe('4,0')
    expect(formatGrade(null)).toBe('—')
  })
})

describe('scoreToGrade · casos de la prueba del 04/12 (máx. 60 pts, exigencia 60 %)', () => {
  it.each([
    [60, 7.0], [55, 6.4], [54, 6.3], [52, 6.0], [48, 5.5], [40, 4.5], [38, 4.3],
    [36, 4.0], [35, 3.9], [31, 3.6], [4, 1.3], [0, 1.0],
  ])('%i pts → %f', (pts, nota) => {
    expect(scoreToGrade(pts, 60)).toBe(nota)
  })
})
