import { Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ErrorBox, Spinner } from '../components/Layout'
import { TeacherQuickAdd } from '../components/TeacherQuickAdd'
import { PageHero, SectionTitle } from '../components/ui'
import { deleteTeacher, fetchTeachers, updateTeacher } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatRut } from '../lib/rut'
import { errorMessage } from '../lib/supabase'
import type { Teacher } from '../types'

export function AdminTeachersPage() {
  const { teacher: me } = useAuth()
  const [list, setList] = useState<Teacher[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => fetchTeachers().then(setList).catch((e) => setError(errorMessage(e)))
  useEffect(() => { void load() }, [])

  async function run(fn: () => Promise<unknown>) {
    setError(null)
    try { await fn(); await load() } catch (e) { setError(errorMessage(e)) }
  }

  if (!list) return error ? <ErrorBox message={error} /> : <Spinner />

  return (
    <div className="space-y-4">
      <PageHero eyebrow="Administración" title="Docentes" subtitle="Los docentes registrados ingresan con su RUT y pueden integrar comisiones evaluadoras." />
      <TeacherQuickAdd onCreated={() => void load()} />
      <ErrorBox message={error} />
      <section className="card overflow-x-auto">
        <SectionTitle icon={Users} eyebrow="Registro" title={`${list.length} docente(s)`} />
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-4 py-2">RUT</th><th className="px-4 py-2">Nombre</th><th className="px-4 py-2">Administrador</th><th /></tr>
          </thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.id} className="border-t border-slate-100">
                <td className="px-4 py-2 font-mono">{formatRut(t.rut)}</td>
                <td className="px-4 py-2">
                  <input
                    className="input"
                    defaultValue={t.full_name}
                    onBlur={(e) => e.target.value.trim() && e.target.value !== t.full_name && void run(() => updateTeacher(t.id, { full_name: e.target.value.trim() }))}
                  />
                </td>
                <td className="px-4 py-2">
                  <input type="checkbox" checked={t.is_admin} disabled={t.id === me?.id}
                    onChange={(e) => void run(() => updateTeacher(t.id, { is_admin: e.target.checked }))} />
                </td>
                <td className="px-4 py-2 text-right">
                  {t.id !== me?.id && (
                    <button className="btn-ghost text-brand"
                      onClick={() => confirm(`¿Eliminar a ${t.full_name}?`) && void run(() => deleteTeacher(t.id))}>Eliminar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
