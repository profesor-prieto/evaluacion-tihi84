import { GraduationCap, LogOut, Settings2, Users } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { isGuideSomewhere } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatRut } from '../lib/rut'

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3">
      <img src={`${import.meta.env.BASE_URL}icono-titulo.png`} alt="" className="h-10 w-10" />
      <span className="flex flex-col leading-tight">
        <span className="text-[15px] font-bold tracking-tight text-white">Evaluación de Título</span>
        <span className="text-[11px] text-white/60">Ingeniería en Informática · TIHI84</span>
      </span>
    </Link>
  )
}

const navCls = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-1.5 border-b-2 py-1 text-sm transition ${
    isActive ? 'border-brand text-white' : 'border-transparent text-white/75 hover:text-white'
  }`

export function Layout({ children }: { children: ReactNode }) {
  const { teacher, logout } = useAuth()
  const [isGuide, setIsGuide] = useState(false)
  useEffect(() => {
    if (!teacher) return setIsGuide(false)
    if (teacher.is_admin) return setIsGuide(true)
    isGuideSomewhere(teacher.id).then(setIsGuide).catch(() => setIsGuide(false))
  }, [teacher])
  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print bg-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <Brand />
          {teacher && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <nav className="flex items-center gap-5">
                <NavLink to="/" end className={navCls}>Proyectos</NavLink>
                {isGuide && <NavLink to="/grades" className={navCls}><GraduationCap className="h-4 w-4" />Notas</NavLink>}
                {teacher.is_admin && (
                  <>
                    <NavLink to="/admin/teachers" className={navCls}><Users className="h-4 w-4" />Docentes</NavLink>
                    <NavLink to="/admin/rubrics" className={navCls}><Settings2 className="h-4 w-4" />Configuración</NavLink>
                  </>
                )}
              </nav>
              <div className="flex items-center gap-3 border-l border-white/15 pl-5">
                <div className="text-right leading-tight">
                  <div className="text-sm font-medium text-white">{teacher.full_name}</div>
                  <div className="text-[11px] text-white/55">{formatRut(teacher.rut)}</div>
                </div>
                <button onClick={() => void logout()} className="btn-light px-3.5 py-1.5" title="Salir">
                  <LogOut className="h-4 w-4" /> Salir
                </button>
              </div>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <footer className="no-print bg-ink text-white/60">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-4 text-xs">
          <span>Proyecto de Título (TIHI84) · Unidad 3: Defensa del Proyecto</span>
          <span>Área Tecnología, Información y Ciberseguridad</span>
        </div>
      </footer>
    </div>
  )
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null
  return <div className="my-3 rounded-xl border border-brand/25 bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">{message}</div>
}

export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand" />
      {label}
    </div>
  )
}
