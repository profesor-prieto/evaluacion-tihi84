import { ChevronRight, ClipboardCheck, IdCard, MonitorPlay, Timer, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
import { ErrorBox } from '../components/Layout'
import { useAuth } from '../lib/auth'
import { formatRut, isValidRut } from '../lib/rut'
import { supabaseConfigured } from '../lib/supabase'

const FEATURES = [
  { icon: ClipboardCheck, text: 'Rúbricas ES4 y ES3 por estudiante' },
  { icon: Timer, text: 'Cronómetro compartido de la presentación' },
  { icon: Users, text: 'Avance de la comisión en tiempo real' },
]

export function LoginPage() {
  const { login } = useAuth()
  const [rut, setRut] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const valid = isValidRut(rut)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return setError('Ingrese un RUT válido (ej.: 12.345.678-5)')
    setBusy(true)
    setError(null)
    try {
      await login(rut)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto mt-6 grid max-w-4xl overflow-hidden rounded-[15px] bg-white shadow-[0_8px_16px_rgba(0,0,0,0.08)] md:grid-cols-2">
      <div className="bg-linear-to-br from-brand via-[#b3124a] to-magenta p-8 text-white">
        <div className="eyebrow text-white/80">Comisión evaluadora</div>
        <h1 className="mt-2 text-3xl font-bold leading-tight">Defensa del Proyecto de Título</h1>
        <p className="mt-3 text-sm text-white/90">
          Evaluación en línea de la exposición final: Defensa del Proyecto (ES4) y Demostración de la Implementación (ES3).
        </p>
        <ul className="mt-8 space-y-3">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15"><Icon className="h-4 w-4" /></span>
              {text}
            </li>
          ))}
        </ul>
      </div>

      <div className="p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand"><IdCard className="h-5 w-5" /></span>
          <div>
            <div className="eyebrow text-slate-500">Ingreso de docentes</div>
            <h2 className="text-xl font-bold">Ingrese con su RUT</h2>
          </div>
        </div>
        {!supabaseConfigured && <ErrorBox message="Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY." />}
        <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4">
          <label className="block">
            <span className="label">RUT</span>
            <input
              className="input text-lg tracking-wide"
              autoComplete="username"
              placeholder="12.345.678-5"
              value={rut}
              onChange={(e) => setRut(formatRut(e.target.value))}
              autoFocus
            />
            {rut.length > 3 && !valid && <span className="mt-1 block text-xs text-brand">RUT inválido</span>}
          </label>
          <ErrorBox message={error} />
          <button type="submit" className="btn-primary w-full py-3" disabled={busy || !valid}>
            {busy ? 'Ingresando…' : 'Ingresar'}
          </button>
          <p className="text-xs text-slate-500">Solo docentes registrados por la coordinación pueden ingresar.</p>
        </form>
        <Link to="/visor" className="link-row mt-6 border-t border-b-0 pt-4 text-sm">
          <span className="flex items-center gap-2"><MonitorPlay className="h-4 w-4 text-brand" />Ver cronómetro de la presentación en curso</span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  )
}
