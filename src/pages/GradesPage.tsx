import { Download, GraduationCap, Info, Percent } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorBox, Spinner } from '../components/Layout'
import { PageHero, SectionTitle } from '../components/ui'
import {
  fetchCourseStudents, fetchGradeConfig, fetchGradingData, fetchInstruments, fetchStudentGrades,
  saveStudentGrade, updateExigencia, updateGradeWeight,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDateTimeShort } from '../lib/format'
import { finalGrade, formatGrade, parseGrade, scoreToGrade, type GradeScale } from '../lib/grades'
import { formatRut } from '../lib/rut'
import { buildInstrumentResults } from '../lib/scoring'
import { errorMessage } from '../lib/supabase'
import type {
  CourseStudent, Evaluation, GradeCode, GradeComponent, GradeSettings, Instrument, Session, SessionEvaluator, Student, StudentGrade,
} from '../types'

interface RubricGrade {
  points: number
  max: number
  grade: number | null // null si faltan indicadores por valorar
  preliminary: boolean // sesión no finalizada o comisión sin terminar
  answered: number
  items: number
}

interface Row {
  cs: CourseStudent
  session: Session | null
  es1: number | null
  es2: number | null
  es3: RubricGrade | null
  es4: RubricGrade | null
  final: number | null
}

interface GradesData {
  course: CourseStudent[]
  grades: StudentGrade[]
  components: GradeComponent[]
  settings: GradeSettings
  instruments: Instrument[]
  sessions: Session[]
  students: Student[]
  evaluators: SessionEvaluator[]
  evaluations: Evaluation[]
}

const gradeTone = (g: number | null, pass: number) =>
  g === null ? 'text-slate-400' : g < pass ? 'text-brand font-bold' : 'text-ink font-bold'

/** Notas del Proyecto de Título: solo para el docente guía de cada sesión (o el administrador). */
export function GradesPage() {
  const { teacher } = useAuth()
  const [data, setData] = useState<GradesData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [course, grades, cfg, instruments, gd] = await Promise.all([
        fetchCourseStudents(), fetchStudentGrades(), fetchGradeConfig(), fetchInstruments(), fetchGradingData(),
      ])
      setData({ course, grades, ...cfg, instruments, ...gd })
      setError(null)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const scale = useMemo<GradeScale | null>(
    () => (data ? { exigencia: data.settings.exigencia, min: data.settings.min_grade, pass: data.settings.pass_grade, max: data.settings.max_grade } : null),
    [data],
  )

  const rows = useMemo<Row[]>(() => {
    if (!data || !scale || !teacher) return []
    const guideOf = (s: Session) =>
      teacher.is_admin || s.created_by === teacher.id ||
      data.evaluators.some((e) => e.session_id === s.id && e.teacher_id === teacher.id && e.role === 'guia')

    const rubricGrade = (code: 'ES3' | 'ES4', session: Session, member: Student): RubricGrade | null => {
      const ins = data.instruments.find((i) => i.code === code)
      if (!ins) return null
      const evs = data.evaluators.filter((e) => e.session_id === session.id)
      const [r] = buildInstrumentResults(ins, [member], evs, data.evaluations.filter((e) => e.session_id === session.id))
      const complete = r.answered === r.itemsCount
      const allDone = evs.length > 0 && evs.every((e) => (code === 'ES4' ? e.completed_es4 : e.completed_es3))
      return {
        points: r.total, max: r.maxTotal, answered: r.answered, items: r.itemsCount,
        grade: complete ? scoreToGrade(r.total, r.maxTotal, scale) : null,
        preliminary: session.status !== 'finalizada' || !allDone,
      }
    }

    const out: Row[] = []
    for (const cs of data.course) {
      const member = data.students.find((st) => st.course_student_id === cs.id)
      const session = member ? data.sessions.find((s) => s.id === member.session_id) ?? null : null
      // Solo el docente guía de su sesión (o el administrador) ve las notas.
      if (session ? !guideOf(session) : !teacher.is_admin) continue
      const g = data.grades.find((x) => x.course_student_id === cs.id)
      const es3 = session && member ? rubricGrade('ES3', session, member) : null
      const es4 = session && member ? rubricGrade('ES4', session, member) : null
      const partial: Record<string, number | null> = {
        ES1: g?.es1 ?? null, ES2: g?.es2 ?? null, ES3: es3?.grade ?? null, ES4: es4?.grade ?? null,
      }
      out.push({ cs, session, es1: partial.ES1, es2: partial.ES2, es3, es4, final: finalGrade(partial, data.components) })
    }
    const time = (r: Row) => (r.session ? Date.parse(r.session.presented_at) : Number.MAX_SAFE_INTEGER)
    return out.sort((a, b) => time(a) - time(b) || a.cs.full_name.localeCompare(b.cs.full_name))
  }, [data, scale, teacher])

  if (error && !data) return <ErrorBox message={error} />
  if (!data || !scale) return <Spinner />

  const weight = (code: GradeCode) => data.components.find((c) => c.code === code)?.weight ?? 0
  const weightSum = data.components.reduce((n, c) => n + c.weight, 0)

  async function onGrade(csId: string, field: 'es1' | 'es2', raw: string, current: number | null) {
    const t = raw.trim()
    const value = t === '' ? null : parseGrade(t, scale!)
    if (t !== '' && value === null) {
      return setError(`Nota inválida: "${raw}". Use valores de ${formatGrade(scale!.min)} a ${formatGrade(scale!.max)}.`)
    }
    if (value === current) return
    try {
      await saveStudentGrade(csId, field, value)
      setData((d) => {
        if (!d) return d
        const exists = d.grades.some((x) => x.course_student_id === csId)
        const grades = exists
          ? d.grades.map((x) => (x.course_student_id === csId ? { ...x, [field]: value } : x))
          : [...d.grades, { course_student_id: csId, es1: null, es2: null, [field]: value }]
        return { ...d, grades }
      })
      setError(null)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  function exportCsv() {
    const head = ['RUT', 'Estudiante', 'Proyecto', 'ES1', 'ES2', 'ES3 pts', 'ES3', 'ES4 pts', 'ES4', 'Nota final']
    const num = (g: number | null) => (g === null ? '' : g.toFixed(1).replace('.', ','))
    const lines = rows.map((r) => [
      formatRut(r.cs.rut), r.cs.full_name, r.session?.project_name ?? '',
      num(r.es1), num(r.es2),
      r.es3 ? String(r.es3.points).replace('.', ',') : '', num(r.es3?.grade ?? null),
      r.es4 ? String(r.es4.points).replace('.', ',') : '', num(r.es4?.grade ?? null),
      num(r.final),
    ])
    const csv = [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `notas-proyecto-titulo-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Agrupar por proyecto
  const groups: { key: string; session: Session | null; rows: Row[] }[] = []
  for (const r of rows) {
    const key = r.session?.id ?? 'sin-proyecto'
    let g = groups.find((x) => x.key === key)
    if (!g) groups.push((g = { key, session: r.session, rows: [] }))
    g.rows.push(r)
  }

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Docente guía"
        title="Notas del Proyecto de Título"
        subtitle={`ES1 ${weight('ES1')}% · ES2 ${weight('ES2')}% · ES3 ${weight('ES3')}% · ES4 ${weight('ES4')}% · Escala al ${data.settings.exigencia}% (nota ${formatGrade(scale.pass)})`}
      >
        <button className="btn-light" onClick={exportCsv} disabled={rows.length === 0}><Download className="h-4 w-4" />Descargar CSV</button>
      </PageHero>

      <ErrorBox message={error} />

      {teacher?.is_admin && (
        <WeightsCard components={data.components} settings={data.settings} weightSum={weightSum} onSaved={load} onError={setError} />
      )}

      <section className="card overflow-x-auto">
        <SectionTitle icon={GraduationCap} eyebrow={`${rows.length} estudiante(s)`} title="Notas por estudiante" />
        <p className="mb-3 flex items-start gap-2 text-xs text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            ES1 y ES2 se ingresan a mano (1,0 a 7,0). ES3 y ES4 se calculan desde la rúbrica resultante con la escala al {data.settings.exigencia}%.
            La nota final pondera las notas ya redondeadas a 1 decimal. <b className="text-amber-600">P</b> = preliminar (sesión sin finalizar).
            En rojo, notas bajo {formatGrade(scale.pass)}.
          </span>
        </p>
        {rows.length === 0 ? (
          <p className="card-flat text-center text-sm text-slate-500">No hay estudiantes de sesiones en las que usted sea docente guía.</p>
        ) : (
          <table className="w-full min-w-[56rem] border-collapse text-sm">
            <thead>
              <tr className="bg-ink text-left text-white">
                <th className="rounded-tl-lg p-2">Estudiante</th>
                <th className="w-20 p-2 text-center">ES1<div className="text-[10px] font-normal text-white/60">{weight('ES1')}%</div></th>
                <th className="w-20 p-2 text-center">ES2<div className="text-[10px] font-normal text-white/60">{weight('ES2')}%</div></th>
                <th className="w-28 p-2 text-center">ES3<div className="text-[10px] font-normal text-white/60">Demostración · {weight('ES3')}%</div></th>
                <th className="w-28 p-2 text-center">ES4<div className="text-[10px] font-normal text-white/60">Defensa · {weight('ES4')}%</div></th>
                <th className="w-24 rounded-tr-lg p-2 text-center">Nota final</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => [
                <tr key={g.key} className="bg-brand-soft text-brand">
                  <td colSpan={6} className="px-2 py-1.5 text-xs font-bold">
                    {g.session ? (
                      <Link to={`/sessions/${g.session.id}`} className="hover:underline">
                        {g.session.project_name} <span className="font-normal opacity-80">· {formatDateTimeShort(g.session.presented_at)}</span>
                      </Link>
                    ) : 'Sin proyecto asignado'}
                  </td>
                </tr>,
                ...g.rows.map((r) => (
                  <tr key={r.cs.id} className="border-b border-slate-100">
                    <td className="p-2">
                      <div className="font-medium">{r.cs.full_name}</div>
                      <div className="text-xs text-slate-500">{formatRut(r.cs.rut)}</div>
                    </td>
                    <td className="p-1.5 text-center"><GradeInput value={r.es1} pass={scale.pass} onCommit={(v) => onGrade(r.cs.id, 'es1', v, r.es1)} /></td>
                    <td className="p-1.5 text-center"><GradeInput value={r.es2} pass={scale.pass} onCommit={(v) => onGrade(r.cs.id, 'es2', v, r.es2)} /></td>
                    <td className="p-2 text-center"><RubricCell g={r.es3} pass={scale.pass} /></td>
                    <td className="p-2 text-center"><RubricCell g={r.es4} pass={scale.pass} /></td>
                    <td className="p-2 text-center">
                      <span className={`inline-block min-w-12 rounded-full px-2.5 py-1 text-base ${
                        r.final === null ? 'text-slate-400' : r.final < scale.pass ? 'bg-brand-soft font-bold text-brand' : 'bg-ink font-bold text-white'
                      }`}>
                        {formatGrade(r.final)}
                      </span>
                    </td>
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

function GradeInput({ value, pass, onCommit }: { value: number | null; pass: number; onCommit: (raw: string) => void }) {
  const [text, setText] = useState(value === null ? '' : formatGrade(value))
  useEffect(() => setText(value === null ? '' : formatGrade(value)), [value])
  return (
    <input
      className={`w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-center outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 ${
        value !== null && value < pass ? 'font-bold text-brand' : 'font-medium'
      }`}
      inputMode="decimal"
      placeholder="—"
      aria-label="Nota"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => onCommit(text)}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  )
}

function RubricCell({ g, pass }: { g: RubricGrade | null; pass: number }) {
  if (!g) return <span className="text-xs text-slate-400">Sin sesión</span>
  if (g.grade === null) {
    return <span className="text-xs text-slate-500" title="Faltan indicadores por valorar">{g.answered}/{g.items} ind.</span>
  }
  return (
    <div title={g.preliminary ? 'Preliminar: la sesión no está finalizada o la comisión no ha terminado' : undefined}>
      <div className={`text-base ${gradeTone(g.grade, pass)}`}>
        {formatGrade(g.grade)}
        {g.preliminary && <span className="ml-0.5 align-super text-[10px] font-normal text-amber-600">P</span>}
      </div>
      <div className="text-[11px] text-slate-500">{String(g.points).replace('.', ',')}/{g.max} pts</div>
    </div>
  )
}

function WeightsCard(props: {
  components: GradeComponent[]
  settings: GradeSettings
  weightSum: number
  onSaved: () => Promise<void>
  onError: (m: string | null) => void
}) {
  const { components, settings, weightSum, onSaved, onError } = props
  async function save(fn: () => Promise<void>) {
    try {
      await fn()
      await onSaved()
      onError(null)
    } catch (e) {
      onError(errorMessage(e))
    }
  }
  const num = (raw: string) => Number(raw.replace(',', '.'))
  const ok = Math.abs(weightSum - 100) < 0.01
  return (
    <section className="card">
      <SectionTitle
        icon={Percent}
        eyebrow="Administración"
        title="Ponderaciones y escala"
        action={<span className={`pill ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>Suma: {weightSum}%{!ok && ' (debería ser 100%)'}</span>}
      />
      <div className="grid gap-3 sm:grid-cols-5">
        {components.map((c) => (
          <label key={c.code} className="card-flat">
            <span className="label">{c.code}</span>
            <div className="flex items-center gap-1">
              <input
                key={`${c.code}-${c.weight}`}
                className="input py-1.5 text-center"
                inputMode="decimal"
                defaultValue={String(c.weight)}
                onBlur={(e) => {
                  const v = num(e.target.value)
                  if (Number.isNaN(v) || v < 0 || v > 100) return onError('Ponderación inválida (0 a 100)')
                  if (v !== c.weight) void save(() => updateGradeWeight(c.code, v))
                }}
              />
              <span className="text-slate-500">%</span>
            </div>
            <span className="mt-1 block text-[11px] text-slate-500">{c.name}</span>
          </label>
        ))}
        <label className="card-flat">
          <span className="label">Exigencia</span>
          <div className="flex items-center gap-1">
            <input
              key={`ex-${settings.exigencia}`}
              className="input py-1.5 text-center"
              inputMode="decimal"
              defaultValue={String(settings.exigencia)}
              onBlur={(e) => {
                const v = num(e.target.value)
                if (Number.isNaN(v) || v <= 0 || v >= 100) return onError('Exigencia inválida (entre 1 y 99)')
                if (v !== settings.exigencia) void save(() => updateExigencia(v))
              }}
            />
            <span className="text-slate-500">%</span>
          </div>
          <span className="mt-1 block text-[11px] text-slate-500">Puntaje para nota {formatGrade(settings.pass_grade)}</span>
        </label>
      </div>
    </section>
  )
}
