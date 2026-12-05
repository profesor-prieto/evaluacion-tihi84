import { CalendarClock, ChevronRight, FolderKanban, MonitorPlay, Plus, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorBox, Spinner } from '../components/Layout'
import { SessionClock } from '../components/SessionClock'
import { PageHero, SectionTitle } from '../components/ui'
import { fetchSessions } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDateTime } from '../lib/format'
import { sortByProximity } from '../lib/suggest'
import { errorMessage } from '../lib/supabase'
import { STATUS_LABEL, type Session } from '../types'

const dayFmt = new Intl.DateTimeFormat('es-CL', { day: '2-digit' })
const monFmt = new Intl.DateTimeFormat('es-CL', { month: 'short' })
const timeFmt = new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit' })

function DateBlock({ iso, highlight = false }: { iso: string; highlight?: boolean }) {
  const d = new Date(iso)
  return (
    <div className={`flex w-16 shrink-0 flex-col items-center rounded-xl py-2 ${highlight ? 'bg-white/15 text-white' : 'bg-brand-soft text-brand'}`}>
      <span className="text-2xl font-bold leading-none">{dayFmt.format(d)}</span>
      <span className="text-[11px] font-bold uppercase">{monFmt.format(d).replace('.', '')}</span>
      <span className={`mt-0.5 text-[11px] ${highlight ? 'text-white/80' : 'text-slate-500'}`}>{timeFmt.format(d)}</span>
    </div>
  )
}

export function HomePage() {
  const { teacher } = useAuth()
  const navigate = useNavigate()
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchSessions().then(setSessions).catch((e) => setError(errorMessage(e)))
  }, [])

  const { sorted, suggested } = useMemo(() => sortByProximity(sessions ?? [], Date.now()), [sessions])
  const firstName = teacher?.full_name.split(' ')[0]

  if (!sessions && !error) return <Spinner />

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="Comisión evaluadora"
        title={`Hola, ${firstName}`}
        subtitle="Seleccione el proyecto de título que va a evaluar."
      >
        <Link to="/visor" className="btn-light" title="Cronómetro de la presentación en curso, a pantalla completa (público)">
          <MonitorPlay className="h-4 w-4" />Visor de tiempo
        </Link>
        {teacher?.is_admin && <Link to="/sessions/new" className="btn-dark"><Plus className="h-4 w-4" />Nueva sesión</Link>}
      </PageHero>
      <ErrorBox message={error} />

      {suggested && (
        <section className="card flex flex-wrap items-center gap-5 border-l-4 border-brand">
          <DateBlock iso={suggested.presented_at} />
          <div className="min-w-0 flex-1">
            <div className="eyebrow flex items-center gap-1.5 text-brand"><Sparkles className="h-3.5 w-3.5" />Sugerido según fecha y hora actual</div>
            <h2 className="mt-1 text-xl font-bold leading-snug">{suggested.project_name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <CalendarClock className="h-4 w-4" />{formatDateTime(suggested.presented_at)}
              <StatusBadge status={suggested.status} />
              <SessionClock presentedAt={suggested.presented_at} compact />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/sessions/${suggested.id}/timer`} className="btn-secondary"><MonitorPlay className="h-4 w-4" />Visor de tiempo</Link>
            <button className="btn-primary" onClick={() => navigate(`/sessions/${suggested.id}`)}>
              Ir a evaluar <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      <section className="card">
        <SectionTitle icon={FolderKanban} eyebrow="Mis comisiones" title="Sesiones de evaluación" />
        {sorted.length === 0 ? (
          <p className="card-flat text-center text-sm text-slate-500">Aún no integra ninguna comisión. Cree una nueva sesión para comenzar.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sorted.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <Link to={`/sessions/${s.id}`} className="group flex min-w-0 flex-1 items-center gap-4 py-3">
                  <DateBlock iso={s.presented_at} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium leading-snug group-hover:text-brand">{s.project_name}</div>
                    <div className="mt-1"><StatusBadge status={s.status} /></div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-brand" />
                </Link>
                <Link to={`/sessions/${s.id}/timer`} className="btn-ghost" title="Visor de tiempo"><MonitorPlay className="h-5 w-5" /></Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export function StatusBadge({ status }: { status: Session['status'] }) {
  const cls =
    status === 'en_curso' ? 'bg-amber-100 text-amber-800' : status === 'finalizada' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
  return <span className={`pill ${cls}`}>{STATUS_LABEL[status]}</span>
}
