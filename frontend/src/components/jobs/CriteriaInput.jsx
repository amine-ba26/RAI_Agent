import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import Button from '../ui/Button'
import { cn } from '../../utils/cn'

export default function CriteriaInput({
  label,
  hint,
  values,
  onChange,
  placeholder = 'Ajouter un critère professionnel…',
  tone = 'brand',
  disabled = false,
}) {
  const [draft, setDraft] = useState('')

  const add = (raw) => {
    const value = raw.trim().replace(/,$/, '')
    if (!value) return
    const exists = values.some((item) => item.toLowerCase() === value.toLowerCase())
    if (exists) {
      setDraft('')
      return
    }
    onChange([...values, value])
    setDraft('')
  }

  const remove = (value) => {
    onChange(values.filter((item) => item !== value))
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-ink-700">{label}</label>
        <span className="text-[10px] text-ink-400">{values.length} critère(s)</span>
      </div>
      <div className="rounded-xl border border-ink-300 bg-white p-2.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
        {values.length ? (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {values.map((value) => (
              <span
                key={value}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium',
                  tone === 'neutral'
                    ? 'border-ink-200 bg-ink-50 text-ink-700'
                    : 'border-brand-200 bg-brand-50 text-brand-800',
                )}
              >
                {value}
                <button
                  type="button"
                  onClick={() => remove(value)}
                  className="rounded p-0.5 hover:bg-white/70"
                  aria-label={`Retirer ${value}`}
                  disabled={disabled}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault()
                add(draft)
              }
            }}
            placeholder={placeholder}
            disabled={disabled}
            className="h-8 min-w-0 flex-1 bg-transparent px-1 text-sm text-ink-900 outline-none placeholder:text-ink-400"
          />
          <Button
            size="sm"
            variant="soft"
            icon={Plus}
            onClick={() => add(draft)}
            disabled={disabled || !draft.trim()}
          >
            Ajouter
          </Button>
        </div>
      </div>
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-ink-500">{hint}</p> : null}
    </div>
  )
}
