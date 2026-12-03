import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** Ícono en recuadro rosa con trazo rojo (estilo de las secciones del portal). */
export function IconTile({ icon: Icon, size = 'md' }: { icon: LucideIcon; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-11 w-11 rounded-xl'
  return (
    <span className={`flex shrink-0 items-center justify-center bg-brand-soft text-brand ${box}`}>
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} strokeWidth={2.2} />
    </span>
  )
}

/** Encabezado de sección: ícono + etiqueta en mayúsculas + título. */
export function SectionTitle(props: { icon: LucideIcon; eyebrow?: string; title: ReactNode; action?: ReactNode }) {
  const { icon, eyebrow, title, action } = props
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <IconTile icon={icon} />
        <div>
          {eyebrow && <div className="eyebrow text-slate-500">{eyebrow}</div>}
          <h2 className="text-lg font-bold leading-tight">{title}</h2>
        </div>
      </div>
      {action}
    </div>
  )
}

/** Banner en degradado rojo → magenta para el título de cada página. */
export function PageHero(props: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  const { eyebrow, title, subtitle, children } = props
  return (
    <section className="hero no-print-bg">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow text-white/80">{eyebrow}</div>}
          <h1 className="mt-1 text-2xl font-bold leading-tight md:text-3xl">{title}</h1>
          {subtitle && <div className="mt-1.5 text-sm text-white/90">{subtitle}</div>}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </section>
  )
}
