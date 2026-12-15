import { Search, X } from 'lucide-react'
import { cn } from '../../utils/cn'

export default function SearchBar({ value, onChange, placeholder = 'Rechercher…', className }) {
  return (
    <div className={cn('relative w-full', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="focus-ring h-10 w-full rounded-lg border border-ink-300 bg-white pl-9 pr-9 text-sm text-ink-900 placeholder:text-ink-400 transition-colors hover:border-ink-400 focus:border-brand-500"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
          aria-label="Effacer la recherche"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  )
}
