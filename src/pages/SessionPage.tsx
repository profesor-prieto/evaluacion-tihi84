import { Check, Link2, MonitorPlay, CalendarClock, CheckCircle2, ChevronRight, ClipboardList, Eraser, FileText, GraduationCap, Lock, Pencil, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ItemEvaluator } from '../components/ItemEvaluator'
import { ErrorBox, Spinner } from '../components/Layout'
import { SessionClock } from '../components/SessionClock'
import { SharedTimer } from '../components/SharedTimer'
import { IconTile, PageHero } from '../components/ui'
import { adminClearEvaluations, deleteEvaluation, deleteEvaluationsFor, fetchInstruments, setCompleted, timerAction, updateSession, upsertEvaluation } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDateTime } from '../lib/format'
import { evaluatorProgress } from '../lib/scoring'
import { errorMessage } from '../lib/supabase'
import { useSessionLive } from '../lib/useSessionLive'
import { ROLE_LABEL, shortText, type Evaluation, type Instrument, type InstrumentCode, type Level } from '../types'
import { StatusBadge } from './HomePage'

export function SessionPage() {
  const { id } = useParams()
  const { teacher } = useAuth()
  const { bundle, setBundle, evaluations, setEvaluations, clockOffset, error, reload } = useSessionLive(id)
  const [instruments, setInstruments] = useState<Instrument[]>([])
  const [tab, setTab] = useState<InstrumentCode>('ES4')
  const [studentId, setStudentId] = useState<string | null>(null)
  const [saving, setSaving] = useState<Set<string>>(new Set())
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    fetchInstruments().then(setInstruments).catch((e) => setActionError(errorMessage(e)))
  }, [])

  useEffect(() => {
    if (bundle && !studentId && bundle.students.length) setStudentId(bundle.students[0].id)
  }, [bundle, studentId])

  const me = bundle?.evaluators.find((e) => e.teacher_id === teacher?.id)
  const isGuide = Boolean(
    teacher && bundle && (teacher.is_admin || bundle.session.created_by === teacher.id || me?.role === 'guia'),
  )
  const instrument = instruments.find((i) => i.code === tab)
  const myEvals = useMemo(() => {
    const m = new Map<string, Evaluation>()
    if (me) for (const e of evaluations) if (e.evaluator_id === me.id) m.set(`${e.student_id}|${e.item_id}`, e)
    return m
  }, [evaluations, me])

  if (error) return <ErrorBox message={error} />
  if (!bundle || instruments.length === 0) return <Spinner />

  const { session, students, evaluators } = bundle
  const finished = session.status === 'finalizada'
  const completedFlag = (code: InstrumentCode) => (code === 'ES4' ? me?.completed_es4 : me?.completed_es3) ?? false
  const locked = finished || completedFlag(tab)
  const canSeeResults = isGuide || (finished && Boolean(me))

  async function setLevel(itemId: string, level: Level | null) {
    if (!me || !studentId) return
    const key = `${studentId}|${itemId}`
    const prev = myEvals.get(key)
    setSaving((s) => new Set(s).add(key))
    setActionError(null)
    try {
      if (level === null) {
        await deleteEvaluation(me.id, studentId, itemId)
        setEvaluations((list) => list.filter((e) => !(e.evaluator_id === me.id && e.student_id === studentId && e.item_id === itemId)))
      } else {
        const saved = await upsertEvaluation({
          session_id: session.id, evaluator_id: me.id, student_id: studentId, item_id: itemId, level, comment: prev?.comment ?? null,
        })
        setEvaluations((list) => [...list.filter((e) => e.id !== saved.id), saved])
      }
    } catch (e) {
      setActionError(errorMessage(e))
    } finally {
      setSaving((s) => { const n = new Set(s); n.delete(key); return n })
    }
  }

  async function clearStudent() {
    if (!me || !studentId || !instrument) return
    const name = students.find((s) => s.id === studentId)?.full_name ?? 'este estudiante'
    const itemIds = instrument.criteria.flatMap((c) => c.items).map((it) => it.id).filter((id) => myEvals.has(`${studentId}|${id}`))
    if (itemIds.length === 0) return
    if (!window.confirm(`¿Quitar sus ${itemIds.length} valoraciones ${instrument.code} de ${name}? Esta acción no se puede deshacer.`)) return
    setActionError(null)
    try {
      await deleteEvaluationsFor(me.id, studentId, itemIds)
      const ids = new Set(itemIds)
      setEvaluations((list) => list.filter((e) => !(e.evaluator_id === me.id && e.student_id === studentId && ids.has(e.item_id))))
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function setComment(itemId: string, comment: string) {
    if (!me || !studentId) return
    const prev = myEvals.get(`${studentId}|${itemId}`)
    if (!prev) return
    try {
      const saved = await upsertEvaluation({ ...prev, comment: comment.trim() || null })
      setEvaluations((list) => [...list.filter((e) => e.id !== saved.id), saved])
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function toggleCompleted(code: InstrumentCode, value: boolean) {
    try {
      await setCompleted(session.id, code, value)
      await reload()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function setStatus(status: 'finalizada' | 'en_curso') {
    const msg = status === 'finalizada'
      ? '¿Finalizar la sesión? Las evaluaciones quedarán cerradas y la comisión podrá ver las rúbricas resultantes.'
      : '¿Reabrir la sesión para permitir modificar evaluaciones?'
    if (!confirm(msg)) return
    try {
      // Al finalizar se detiene el cronómetro (luego ya no se puede controlar).
      if (status === 'finalizada' && session.timer_running) await timerAction(session.id, 'pause')
      await updateSession(session.id, { status })
      await reload()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  const evaluating = Boolean(me)
  const instrumentItemsCount = instrument ? instrument.criteria.reduce((n, c) => n + c.items.length, 0) : 0

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Sesión de evaluación"
        title={session.project_name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <CalendarClock className="h-4 w-4" />{formatDateTime(session.presented_at)}
            <StatusBadge status={session.status} />
          </span>
        }
      >
        {isGuide && <Link to={`/sessions/${session.id}/edit`} className="btn-light"><Pencil className="h-4 w-4" />Editar datos</Link>}
      </PageHero>

      <ErrorBox message={actionError} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Columna lateral: en móvil va primero (cronómetro arriba). */}
        <aside className="contents lg:sticky lg:top-4 lg:order-2 lg:block lg:space-y-5">
          <div className="order-1 space-y-3 lg:order-none">
          <SessionClock presentedAt={session.presented_at} clockOffset={clockOffset} />
          <SharedTimer
            session={session}
            clockOffset={clockOffset}
            canControl={isGuide && !finished}
            onChange={(s) => setBundle((b) => b && { ...b, session: s })}
          />
          <div className="no-print flex gap-2">
            <Link to={`/sessions/${session.id}/timer`} className="btn-secondary flex-1">
              <MonitorPlay className="h-4 w-4" />Abrir visor de tiempo
            </Link>
            <CopyLinkButton path={`/sessions/${session.id}/timer`} />
          </div>
          </div>

          <section className="card order-3 space-y-4 lg:order-none">
            <div>
              <div className="mb-2 flex items-center gap-2"><IconTile icon={GraduationCap} size="sm" /><span className="eyebrow text-slate-500">Integrantes</span></div>
              <ul className="space-y-1 text-sm">{students.map((s, i) => <li key={s.id}><span className="mr-2 text-slate-400">{i + 1}.</span>{s.full_name}</li>)}</ul>
            </div>
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center gap-2"><IconTile icon={Users} size="sm" /><span className="eyebrow text-slate-500">Comisión evaluadora</span></div>
              <ul className="space-y-3 text-sm">
                {evaluators.map((ev) => {
                  const done4 = ev.completed_es4, done3 = ev.completed_es3
                  return (
                    <li key={ev.id}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="leading-tight">
                          <div className="font-medium">{ev.teacher?.full_name}</div>
                          <div className="text-xs text-slate-500">{ROLE_LABEL[ev.role]}</div>
                        </div>
                        <div className="flex gap-1">
                          <span className={`pill ${done4 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>ES4{done4 && ' ✓'}</span>
                          <span className={`pill ${done3 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>ES3{done3 && ' ✓'}</span>
                        </div>
                      </div>
                      {isGuide && (
                        <div className="mt-1.5 grid grid-cols-2 gap-2">
                          {instruments.map((ins) => {
                            const p = evaluatorProgress(ins, students, ev.id, evaluations)
                            return <ProgressBar key={ins.code} label={ins.code} done={p.done} required={p.required} />
                          })}
                        </div>
                      )}
                      {teacher?.is_admin && !finished && ev.teacher_id !== teacher.id && evaluations.some((x) => x.evaluator_id === ev.id) && (
                        <AdminClearPanel
                          evaluatorName={ev.teacher?.full_name ?? 'el evaluador'}
                          students={students}
                          onClear={async (studentId, code) => {
                            const n = await adminClearEvaluations(ev.id, studentId, code)
                            await reload()
                            return n
                          }}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
            {isGuide && (
              <div className="border-t border-slate-100 pt-4">
                {finished
                  ? <button className="btn-secondary w-full" onClick={() => void setStatus('en_curso')}>Reabrir sesión</button>
                  : <button className="btn-dark w-full" onClick={() => void setStatus('finalizada')}><Lock className="h-4 w-4" />Finalizar sesión</button>}
              </div>
            )}
          </section>

          {canSeeResults && (
            <section className="card order-4 lg:order-none">
              <div className="mb-1 flex items-center gap-2"><IconTile icon={FileText} size="sm" /><span className="eyebrow text-slate-500">Rúbricas resultantes</span></div>
              {instruments.map((i) => (
                <Link key={i.code} to={`/sessions/${session.id}/results/${i.code}`} className="link-row text-sm last:border-0">
                  <span><b>{i.code}</b> · {i.name}</span><ChevronRight className="h-4 w-4" />
                </Link>
              ))}
            </section>
          )}
        </aside>

        <section className="card order-2 lg:order-1">
          {evaluating && me ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <IconTile icon={ClipboardList} />
                  <div>
                    <div className="eyebrow text-slate-500">Mi evaluación</div>
                    <h2 className="text-lg font-bold leading-tight">Rúbrica por estudiante</h2>
                  </div>
                </div>
                <div className="inline-flex rounded-full bg-surface p-1" role="tablist">
                  {instruments.map((i) => (
                    <button
                      key={i.code}
                      role="tab"
                      aria-selected={tab === i.code}
                      title={i.name}
                      onClick={() => setTab(i.code)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition ${tab === i.code ? 'bg-ink text-white shadow' : 'text-slate-600 hover:text-ink'}`}
                    >
                      {i.code} <span className="hidden font-normal sm:inline">· {i.name.replace(' de la Implementación', '').replace(' del Proyecto', '')}</span>
                      {completedFlag(i.code) && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    </button>
                  ))}
                </div>
              </div>

              {instrument && (
                <>
                  <div className="flex flex-wrap gap-2">
                    {students.map((s) => {
                      const done = instrument.criteria.flatMap((c) => c.items).filter((it) => myEvals.has(`${s.id}|${it.id}`)).length
                      const full = done === instrumentItemsCount
                      const active = studentId === s.id
                      return (
                        <button
                          key={s.id}
                          onClick={() => setStudentId(s.id)}
                          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                            active ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white hover:border-brand hover:text-brand'
                          }`}
                        >
                          {s.full_name}
                          <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? 'bg-white/20' : full ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                            {done}/{instrumentItemsCount}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {studentId && (() => {
                    const mine = instrument.criteria.flatMap((c) => c.items).filter((it) => myEvals.has(`${studentId}|${it.id}`)).length
                    return (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{finished ? '' : locked ? `Su ${instrument.code} está finalizado: use «Reabrir mi ${instrument.code}» (abajo) para modificar o quitar valoraciones.` : 'Para quitar una valoración, toque de nuevo el nivel marcado o use «Quitar».'}</span>
                        {mine > 0 && !locked && (
                          <button type="button" className="btn-ghost text-xs" onClick={() => void clearStudent()}>
                            <Eraser className="h-3.5 w-3.5" />Limpiar mis {mine} valoraciones {instrument.code} de este estudiante
                          </button>
                        )}
                      </div>
                    )
                  })()}

                  {studentId && instrument.criteria.map((c) => (
                    <div key={c.id} className="space-y-2">
                      <h3 className="flex items-baseline gap-2 border-l-4 border-brand pl-3" title={c.description}>
                        <span className="eyebrow text-brand">Criterio {c.code}</span>
                        <span className="text-sm font-medium text-slate-700">{shortText(c)}</span>
                      </h3>
                      {c.items.map((it) => {
                        const key = `${studentId}|${it.id}`
                        return (
                          <ItemEvaluator
                            key={key}
                            code={`${c.code}.${it.number}`}
                            item={it}
                            value={myEvals.get(key)}
                            disabled={locked}
                            saving={saving.has(key)}
                            onLevel={(l) => void setLevel(it.id, l)}
                            onComment={(txt) => void setComment(it.id, txt)}
                          />
                        )
                      })}
                    </div>
                  ))}

                  <FinishBar
                    code={tab}
                    done={evaluatorProgress(instrument, students, me.id, evaluations)}
                    completed={completedFlag(tab)}
                    finished={finished}
                    onToggle={(v) => void toggleCompleted(tab, v)}
                  />
                </>
              )}
            </div>
          ) : (
            <div className="card-flat text-sm text-slate-600">Usted no integra la comisión evaluadora de esta sesión; solo puede administrarla.</div>
          )}
        </section>
      </div>
    </div>
  )
}

function ProgressBar({ label, done, required }: { label: string; done: number; required: number }) {
  const pct = required ? Math.round((done / required) * 100) : 0
  return (
    <div>
      <div className="flex justify-between text-[11px] text-slate-500"><span>{label}</span><span>{done}/{required}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-emerald-500' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function FinishBar(props: {
  code: InstrumentCode
  done: { done: number; required: number }
  completed: boolean
  finished: boolean
  onToggle: (v: boolean) => void
}) {
  const { code, done, completed, finished, onToggle } = props
  const complete = done.done >= done.required
  if (finished) return <p className="card-flat flex items-center gap-2 text-sm text-slate-600"><Lock className="h-4 w-4" />La sesión está finalizada; las evaluaciones están cerradas.</p>
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[15px] bg-surface p-4">
      <div className="text-sm">
        <b>{code}:</b> {done.done} de {done.required} valoraciones <span className="text-slate-500">(todos los integrantes)</span>
        {!complete && !completed && <span className="ml-1 font-medium text-brand">· faltan {done.required - done.done}</span>}
      </div>
      {completed ? (
        <button className="btn-secondary" onClick={() => onToggle(false)}>Reabrir mi {code}</button>
      ) : (
        <button className="btn-primary" disabled={!complete} onClick={() => onToggle(true)}><CheckCircle2 className="h-4 w-4" />Finalizar mi {code}</button>
      )}
    </div>
  )
}

/** Administrador: limpia las valoraciones de otro evaluador para que vuelva a evaluar (no las edita). */
function AdminClearPanel(props: {
  evaluatorName: string
  students: { id: string; full_name: string }[]
  onClear: (studentId: string | null, code: InstrumentCode | null) => Promise<number>
}) {
  const { evaluatorName, students, onClear } = props
  const [open, setOpen] = useState(false)
  const [studentId, setStudentId] = useState('')
  const [code, setCode] = useState<'' | InstrumentCode>('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  if (!open) {
    return (
      <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand" onClick={() => { setOpen(true); setMsg(null) }}>
        <Eraser className="h-3.5 w-3.5" />Limpiar valoraciones…
      </button>
    )
  }
  const who = studentId ? students.find((s) => s.id === studentId)?.full_name : 'todos los integrantes'
  const what = code || 'ES4 y ES3'
  async function run() {
    if (!window.confirm(`¿Borrar las valoraciones ${what} de ${evaluatorName} para ${who}?\nTambién se reabre su «Finalizar». No se puede deshacer.`)) return
    setBusy(true)
    try {
      const n = await onClear(studentId || null, code || null)
      window.alert(`Se borraron ${n} valoración(es) de ${evaluatorName}.`)
      setOpen(false)
    } catch (e) {
      setMsg(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-2 space-y-2 rounded-xl border border-brand/30 bg-brand-soft/40 p-2.5 text-xs">
      <div className="font-semibold text-brand">Administrador · limpiar valoraciones de {evaluatorName}</div>
      <select className="input py-1 text-xs" value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-label="Estudiante">
        <option value="">Todos los integrantes</option>
        {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
      </select>
      <select className="input py-1 text-xs" value={code} onChange={(e) => setCode(e.target.value as '' | InstrumentCode)} aria-label="Instrumento">
        <option value="">ES4 y ES3</option>
        <option value="ES4">Solo ES4</option>
        <option value="ES3">Solo ES3</option>
      </select>
      <p className="text-slate-500">El docente deberá volver a evaluar. No se editan sus valoraciones.</p>
      <div className="flex gap-2">
        <button type="button" className="btn-primary px-3 py-1 text-xs" disabled={busy} onClick={() => void run()}><Eraser className="h-3.5 w-3.5" />Limpiar</button>
        <button type="button" className="btn-ghost px-3 py-1 text-xs" disabled={busy} onClick={() => setOpen(false)}>Cancelar</button>
      </div>
      {msg && <p className="text-slate-600">{msg}</p>}
    </div>
  )
}

/** Copia el enlace público del visor (no requiere ingreso) para compartirlo con el grupo. */
function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}${window.location.pathname}#${path}`
  return (
    <button
      type="button"
      className="btn-secondary px-3.5"
      title={`Copiar enlace público del visor: ${url}`}
      onClick={() => {
        void navigator.clipboard?.writeText(url).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        })
      }}
    >
      {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Link2 className="h-4 w-4" />}
      <span className="sr-only">Copiar enlace público</span>
    </button>
  )
}
