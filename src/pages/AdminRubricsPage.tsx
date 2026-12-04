import { CalendarClock, ListChecks } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ErrorBox, Spinner } from '../components/Layout'
import { PageHero, SectionTitle } from '../components/ui'
import { fetchInstruments, updateLevelPoints, updateSessionMinutes } from '../lib/api'
import { setSessionMinutesCache, useSessionMinutes } from '../lib/useSessionMinutes'
import { formatPoints } from '../lib/format'
import { maxPoints } from '../lib/scoring'
import { errorMessage } from '../lib/supabase'
import { LEVELS, LEVEL_LABEL, shortText, type Instrument, type Level } from '../types'

/** Edición del puntaje que otorga cada nivel de valoración en cada indicador. */
export function AdminRubricsPage() {
  const [instruments, setInstruments] = useState<Instrument[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const load = () => fetchInstruments().then(setInstruments).catch((e) => setError(errorMessage(e)))
  useEffect(() => { void load() }, [])

  async function save(itemId: string, level: Level, raw: string, current: number) {
    const value = Number(raw.replace(',', '.'))
    if (Number.isNaN(value) || value < 0) return setError('Puntaje inválido')
    if (value === current) return
    setError(null)
    try {
      await updateLevelPoints(itemId, level, value)
      setSaved(`${itemId}|${level}`)
      await load()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  if (!instruments) return error ? <ErrorBox message={error} /> : <Spinner />

  return (
    <div className="space-y-5">
      <PageHero eyebrow="Administración" title="Configuración" subtitle="Duración de las sesiones y puntajes por nivel de cada indicador." />
      <SessionMinutesCard onError={setError} />
      <ErrorBox message={error} />
      {instruments.map((ins) => {
        const items = ins.criteria.flatMap((c) => c.items.map((i) => ({ c, i })))
        const max = items.reduce((n, x) => n + maxPoints(x.i), 0)
        return (
          <section key={ins.code} className="card overflow-x-auto">
            <p className="mb-2 text-xs text-slate-500">Los cambios de puntaje afectan el cálculo de todas las rúbricas resultantes, también de sesiones ya evaluadas.</p>
            <SectionTitle icon={ListChecks} eyebrow={`Puntaje máximo ${formatPoints(max)}`} title={`${ins.code} – ${ins.name}`} />
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr><th className="py-1">Indicador</th>{LEVELS.map((l) => <th key={l} className="w-28 py-1 text-center">{LEVEL_LABEL[l]}</th>)}</tr>
              </thead>
              <tbody>
                {items.map(({ c, i }) => (
                  <tr key={i.id} className="border-t border-slate-100 align-top">
                    <td className="py-2 pr-3"><span className="font-mono text-xs font-semibold">{c.code}.{i.number}</span> <span title={i.description}>{shortText(i)}</span></td>
                    {LEVELS.map((l) => (
                      <td key={l} className="py-2 text-center">
                        <input
                          key={`${i.id}-${l}-${i.points[l]}`}
                          className={`input w-20 text-center ${saved === `${i.id}|${l}` ? 'border-green-500' : ''}`}
                          inputMode="decimal"
                          defaultValue={formatPoints(i.points[l])}
                          onBlur={(e) => void save(i.id, l, e.target.value, i.points[l])}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
    </div>
  )
}

function SessionMinutesCard({ onError }: { onError: (m: string | null) => void }) {
  const minutes = useSessionMinutes()
  const [saved, setSaved] = useState(false)
  async function save(raw: string) {
    const v = Number(raw.trim())
    if (!Number.isInteger(v) || v < 5 || v > 480) return onError('Duración inválida: use minutos enteros entre 5 y 480.')
    if (v === minutes) return
    try {
      await updateSessionMinutes(v)
      setSessionMinutesCache(v)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      onError(null)
    } catch (e) {
      onError(errorMessage(e))
    }
  }
  return (
    <section className="card">
      <SectionTitle icon={CalendarClock} eyebrow="Sesiones" title="Duración de cada sesión" />
      <div className="flex flex-wrap items-center gap-3">
        <input
          key={minutes}
          className={`input w-28 text-center ${saved ? 'border-emerald-500' : ''}`}
          inputMode="numeric"
          defaultValue={String(minutes)}
          onBlur={(e) => void save(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-label="Duración en minutos"
        />
        <span className="text-sm text-slate-600">minutos</span>
        <p className="w-full text-xs text-slate-500 sm:w-auto">
          La comisión ve cuántos minutos quedan del bloque, desde la fecha y hora programadas de cada sesión. No se muestra en el visor público.
        </p>
      </div>
    </section>
  )
}
