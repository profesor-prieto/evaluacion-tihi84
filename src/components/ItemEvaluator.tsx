import { useEffect, useState } from 'react'
import { formatPoints } from '../lib/format'
import { LEVELS, LEVEL_LABEL, shortText, type Evaluation, type Level, type RubricItem } from '../types'

const LEVEL_STYLE: Record<Level, string> = {
  excelente: 'border-emerald-600 bg-emerald-600 text-white shadow-sm',
  bueno: 'border-amber-500 bg-amber-500 text-white shadow-sm',
  insatisfactorio: 'border-brand bg-brand text-white shadow-sm',
}

interface Props {
  code: string
  item: RubricItem
  value: Evaluation | undefined
  disabled: boolean
  saving: boolean
  onLevel: (level: Level | null) => void
  onComment: (comment: string) => void
}

/** Un indicador en una fila compacta: texto breve, tres niveles y observación opcional. */
export function ItemEvaluator({ code, item, value, disabled, saving, onLevel, onComment }: Props) {
  const [comment, setComment] = useState(value?.comment ?? '')
  const [showComment, setShowComment] = useState(false)
  const [showFull, setShowFull] = useState(false)
  useEffect(() => setComment(value?.comment ?? ''), [value?.comment])
  const short = shortText(item)
  const hasFull = short !== item.description

  return (
    <div className={`rounded-xl border px-3.5 py-2.5 transition ${value ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-surface/60'}`}>
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold ${value ? 'bg-ink text-white' : 'bg-slate-200 text-slate-600'}`}>{code}</span>
          <div className="min-w-0 text-sm">
            <span title={item.description}>{short}</span>
            {hasFull && (
              <button type="button" className="ml-1 text-xs text-slate-400 hover:text-brand" onClick={() => setShowFull((v) => !v)}>
                {showFull ? '▴' : 'ⓘ'}
              </button>
            )}
            {showFull && <p className="mt-1 text-xs text-slate-500">{item.description}</p>}
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-3 gap-1.5 md:w-80" role="radiogroup" aria-label={`Indicador ${code}`}>
          {LEVELS.map((l) => {
            const active = value?.level === l
            return (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                title={`${LEVEL_LABEL[l]}: ${formatPoints(item.points[l])} pts`}
                onClick={() => onLevel(active ? null : l)}
                className={`rounded-full border px-1 py-1.5 text-xs font-bold leading-tight transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  active ? LEVEL_STYLE[l] : 'border-slate-300 bg-white text-slate-700 hover:border-ink'
                }`}
              >
                {LEVEL_LABEL[l]}
                <span className={`block text-[10px] font-normal ${active ? 'text-white/90' : 'text-slate-500'}`}>{formatPoints(item.points[l])} pts</span>
              </button>
            )
          })}
        </div>
      </div>
      {(value?.comment || (value && !disabled) || saving) && (
        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
          {value && !disabled ? (
            <button type="button" className="text-slate-500 hover:text-brand" onClick={() => setShowComment((v) => !v)}>
              {showComment ? 'Ocultar observación' : value.comment ? `Obs.: ${value.comment}` : '+ Observación'}
            </button>
          ) : (
            <span className="text-slate-500">{value?.comment ? `Obs.: ${value.comment}` : ''}</span>
          )}
          <span className="flex items-center gap-3">
            {saving && <span className="text-slate-400">Guardando…</span>}
            {value && !disabled && !saving && (
              <button type="button" className="text-slate-400 hover:text-brand" title="Quitar la valoración de este indicador" onClick={() => onLevel(null)}>
                ✕ Quitar
              </button>
            )}
          </span>
        </div>
      )}
      {showComment && value && !disabled && (
        <textarea
          className="input mt-1 text-sm"
          rows={2}
          placeholder="Observaciones (opcional)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onBlur={() => comment !== (value.comment ?? '') && onComment(comment)}
        />
      )}
    </div>
  )
}
