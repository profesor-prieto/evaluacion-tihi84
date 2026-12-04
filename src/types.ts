export type Level = 'excelente' | 'bueno' | 'insatisfactorio'
export type InstrumentCode = 'ES4' | 'ES3'
export type EvaluatorRole = 'guia' | 'director' | 'acompanante'
export type SessionStatus = 'programada' | 'en_curso' | 'finalizada'

export const LEVELS: Level[] = ['excelente', 'bueno', 'insatisfactorio']
export const LEVEL_LABEL: Record<Level, string> = {
  excelente: 'Excelente',
  bueno: 'Bueno',
  insatisfactorio: 'Insatisfactorio',
}
/** Texto breve para pantalla (o el oficial si no hay versión breve). */
export const shortText = (x: { description: string; short_description: string | null }) =>
  x.short_description?.trim() || x.description

export const ROLE_LABEL: Record<EvaluatorRole, string> = {
  guia: 'Docente Guía',
  director: 'Director de Carrera',
  acompanante: 'Docente Acompañante',
}
export const STATUS_LABEL: Record<SessionStatus, string> = {
  programada: 'Programada',
  en_curso: 'En curso',
  finalizada: 'Finalizada',
}

export interface Teacher {
  id: string
  rut: string
  full_name: string
  email: string | null
  is_admin: boolean
}

export interface RubricItem {
  id: string
  criterion_id: string
  number: number
  description: string
  short_description: string | null
  weight: number
  sort: number
  points: Record<Level, number>
}

export interface RubricCriterion {
  id: string
  instrument_code: InstrumentCode
  code: string
  description: string
  short_description: string | null
  sort: number
  items: RubricItem[]
}

export interface Instrument {
  code: InstrumentCode
  name: string
  weight: number
  sort: number
  criteria: RubricCriterion[]
}

export interface Session {
  id: string
  project_name: string
  presented_at: string
  director_name: string
  created_by: string
  status: SessionStatus
  timer_running: boolean
  timer_started_at: string | null
  timer_accumulated_ms: number
}

export interface Student {
  id: string
  session_id: string
  full_name: string
  sort: number
  course_student_id?: string | null
}

/** Estudiante del curso (independiente de las sesiones). */
export interface CourseStudent {
  id: string
  rut: string
  full_name: string
}

export interface StudentGrade {
  course_student_id: string
  es1: number | null
  es2: number | null
}

export type GradeCode = 'ES1' | 'ES2' | 'ES3' | 'ES4'

export interface GradeComponent {
  code: GradeCode
  name: string
  weight: number
  sort: number
}

export interface GradeSettings {
  exigencia: number
  min_grade: number
  pass_grade: number
  max_grade: number
}

export interface SessionEvaluator {
  id: string
  session_id: string
  teacher_id: string
  role: EvaluatorRole
  completed_es4: boolean
  completed_es3: boolean
  teacher?: Teacher
}

export interface Evaluation {
  id?: string
  session_id: string
  evaluator_id: string
  student_id: string
  item_id: string
  level: Level
  comment: string | null
}
