import { FileText, GraduationCap, Plus, Save, Trash2, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ErrorBox, Spinner } from '../components/Layout'
import { StudentQuickAdd } from '../components/StudentQuickAdd'
import { TeacherQuickAdd } from '../components/TeacherQuickAdd'
import { PageHero, SectionTitle } from '../components/ui'
import {
  deleteSession, fetchCourseStudents, fetchSessionBundle, fetchStudentAssignments, fetchTeachers, saveSession, type SessionDraft,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import { toLocalInput } from '../lib/format'
import { formatRut } from '../lib/rut'
import { errorMessage } from '../lib/supabase'
import { ROLE_LABEL, type CourseStudent, type EvaluatorRole, type Teacher } from '../types'

function emptyDraft(teacherId: string): SessionDraft {
  const d = new Date()
  d.setMinutes(0, 0, 0)
  d.setHours(d.getHours() + 1)
  return {
    project_name: '',
    presented_at: toLocalInput(d),
    students: [{ full_name: '' }, { full_name: '' }, { full_name: '' }],
    evaluators: [{ teacher_id: teacherId, role: 'guia' }],
  }
}

export function SessionFormPage() {
  const { id } = useParams()
  const { teacher } = useAuth()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<SessionDraft | null>(id ? null : emptyDraft(teacher!.id))
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [course, setCourse] = useState<CourseStudent[]>([])
  const [assigned, setAssigned] = useState<{ course_student_id: string; session_id: string; project_name: string }[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchTeachers().then(setTeachers).catch((e) => setError(errorMessage(e)))
    fetchCourseStudents().then(setCourse).catch((e) => setError(errorMessage(e)))
    fetchStudentAssignments().then(setAssigned).catch(() => setAssigned([]))
    if (id) {
      fetchSessionBundle(id)
        .then(({ session, students, evaluators }) =>
          setDraft({
            project_name: session.project_name,
            presented_at: toLocalInput(session.presented_at),
            students: students.map((s) => ({ id: s.id, full_name: s.full_name, course_student_id: s.course_student_id ?? null })),
            evaluators: evaluators.map((e) => ({ id: e.id, teacher_id: e.teacher_id, role: e.role })),
          }),
        )
        .catch((e) => setError(errorMessage(e)))
    }
  }, [id])

  if (!draft) return error ? <ErrorBox message={error} /> : <Spinner />

  const set = (patch: Partial<SessionDraft>) => setDraft({ ...draft, ...patch })
  const usedTeachers = new Set(draft.evaluators.map((e) => e.teacher_id))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!draft) return
    const students = draft.students.filter((s) => s.course_student_id || s.full_name.trim())
    if (!draft.project_name.trim()) return setError('Ingrese el nombre del proyecto')
    if (students.length === 0) return setError('Agregue al menos un integrante')
    if (students.some((x) => !x.course_student_id)) return setError('Seleccione a cada integrante desde el registro del curso (con RUT)')
    if (draft.evaluators.length === 0 || draft.evaluators.some((x) => !x.teacher_id)) return setError('Complete la comisión evaluadora')
    if (!draft.evaluators.some((x) => x.role === 'guia')) return setError('La comisión debe incluir un Docente Guía')
    setBusy(true)
    setError(null)
    try {
      const sid = await saveSession({ ...draft, students }, teacher!.id, id)
      navigate(`/sessions/${sid}`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!id || !confirm('¿Eliminar esta sesión y todas sus evaluaciones? Esta acción no se puede deshacer.')) return
    try {
      await deleteSession(id)
      navigate('/')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="space-y-6">
      <PageHero
        eyebrow="Sesión de evaluación"
        title={id ? 'Editar sesión' : 'Nueva sesión'}
        subtitle="Datos del proyecto, integrantes del equipo y comisión evaluadora."
      />

      <section className="card">
        <SectionTitle icon={FileText} eyebrow="Paso 1" title="Datos del proyecto" />
        <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <label>
          <span className="label">Nombre del Proyecto de Título</span>
          <input className="input" value={draft.project_name} onChange={(e) => set({ project_name: e.target.value })} required />
        </label>
        <label>
          <span className="label">Fecha y hora de exposición</span>
          <input type="datetime-local" className="input" value={draft.presented_at} onChange={(e) => set({ presented_at: e.target.value })} required />
        </label>
        </div>
      </section>

      <section className="card space-y-3">
        <SectionTitle
          icon={GraduationCap}
          eyebrow="Paso 2"
          title="Integrantes del equipo"
          action={<button type="button" className="btn-secondary" onClick={() => set({ students: [...draft.students, { full_name: '' }] })}><Plus className="h-4 w-4" />Agregar integrante</button>}
        />
        {draft.students.map((s, i) => {
          const taken = new Set(draft.students.filter((_, j) => j !== i).map((x) => x.course_student_id).filter(Boolean))
          return (
            <div key={s.id ?? `n${i}`} className="flex gap-2">
              <span className="w-6 pt-2.5 text-right text-sm text-slate-500">{i + 1}.</span>
              <div className="flex-1">
                <select
                  className="input"
                  value={s.course_student_id ?? ''}
                  onChange={(e) => {
                    const cs = course.find((c) => c.id === e.target.value)
                    set({ students: draft.students.map((x, j) => (j === i ? { ...x, course_student_id: cs?.id ?? null, full_name: cs?.full_name ?? '' } : x)) })
                  }}
                >
                  <option value="">— Seleccione estudiante del curso —</option>
                  {course.map((c) => {
                    const other = assigned.find((a) => a.course_student_id === c.id && a.session_id !== id)
                    return (
                      <option key={c.id} value={c.id} disabled={taken.has(c.id) || Boolean(other)}>
                        {c.full_name} ({formatRut(c.rut)}){other ? ` · en ${other.project_name}` : ''}
                      </option>
                    )
                  })}
                </select>
                {!s.course_student_id && s.full_name && (
                  <p className="mt-1 text-xs text-amber-700">Integrante anterior sin RUT: “{s.full_name}”. Selecciónelo del curso para vincularlo.</p>
                )}
              </div>
              <button
                type="button"
                className="btn-ghost"
                title="Quitar integrante"
                onClick={() => {
                  if (s.id && !confirm('Quitar este integrante borrará sus evaluaciones. ¿Continuar?')) return
                  set({ students: draft.students.filter((_, j) => j !== i) })
                }}
              >✕</button>
            </div>
          )
        })}
        <StudentQuickAdd
          onCreated={(cs) => {
            setCourse((list) => [...list, cs].sort((a, b) => a.full_name.localeCompare(b.full_name)))
            const empty = draft.students.findIndex((x) => !x.course_student_id && !x.full_name)
            const entry = { course_student_id: cs.id, full_name: cs.full_name }
            set({ students: empty >= 0 ? draft.students.map((x, j) => (j === empty ? { ...x, ...entry } : x)) : [...draft.students, entry] })
          }}
        />
      </section>

      <section className="card space-y-3">
        <SectionTitle
          icon={Users}
          eyebrow="Paso 3"
          title="Comisión evaluadora"
          action={<button type="button" className="btn-secondary" onClick={() => set({ evaluators: [...draft.evaluators, { teacher_id: '', role: 'acompanante' }] })}><Plus className="h-4 w-4" />Agregar evaluador</button>}
        />
        {draft.evaluators.map((ev, i) => (
          <div key={ev.id ?? `n${i}`} className="flex flex-wrap gap-2">
            <select
              className="input min-w-64 flex-1"
              value={ev.teacher_id}
              onChange={(e) => set({ evaluators: draft.evaluators.map((x, j) => (j === i ? { ...x, teacher_id: e.target.value } : x)) })}
            >
              <option value="">— Seleccione docente —</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id} disabled={usedTeachers.has(t.id) && t.id !== ev.teacher_id}>
                  {t.full_name} ({formatRut(t.rut)})
                </option>
              ))}
            </select>
            <select
              className="input w-56"
              value={ev.role}
              onChange={(e) => set({ evaluators: draft.evaluators.map((x, j) => (j === i ? { ...x, role: e.target.value as EvaluatorRole } : x)) })}
            >
              {(Object.keys(ROLE_LABEL) as EvaluatorRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            <button type="button" className="btn-ghost" title="Quitar evaluador" onClick={() => set({ evaluators: draft.evaluators.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <TeacherQuickAdd onCreated={(t) => setTeachers((list) => [...list, t].sort((a, b) => a.full_name.localeCompare(b.full_name)))} />
      </section>

      <ErrorBox message={error} />
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <button type="submit" className="btn-primary" disabled={busy}><Save className="h-4 w-4" />{busy ? 'Guardando…' : 'Guardar sesión'}</button>
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>Cancelar</button>
        </div>
        {id && <button type="button" className="btn-danger" onClick={() => void onDelete()}><Trash2 className="h-4 w-4" />Eliminar sesión</button>}
      </div>
    </form>
  )
}
