import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { createCourseStudent } from '../lib/api'
import { formatRut, isValidRut, normalizeRut } from '../lib/rut'
import { errorMessage } from '../lib/supabase'
import type { CourseStudent } from '../types'

/** Registro rápido de un estudiante en el curso (RUT + nombre completo). */
export function StudentQuickAdd({ onCreated }: { onCreated: (s: CourseStudent) => void }) {
  const [rut, setRut] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function add() {
    if (!isValidRut(rut)) return setError('RUT inválido')
    if (!name.trim()) return setError('Ingrese el nombre completo')
    setBusy(true)
    setError(null)
    try {
      onCreated(await createCourseStudent(normalizeRut(rut), name.trim()))
      setRut('')
      setName('')
    } catch (e) {
      const msg = errorMessage(e)
      setError(msg.includes('duplicate') ? 'Ya existe un estudiante con ese RUT' : msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-surface/60 p-3">
      <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Registrar estudiante nuevo en el curso</div>
      <div className="flex flex-wrap gap-2">
        <input className="input w-40" placeholder="RUT" value={rut} onChange={(e) => setRut(formatRut(e.target.value))} />
        <input className="input min-w-48 flex-1" placeholder="Nombre completo" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn-dark" disabled={busy} onClick={() => void add()}><UserPlus className="h-4 w-4" />Registrar</button>
      </div>
      {error && <p className="mt-1 text-xs text-brand">{error}</p>}
    </div>
  )
}
