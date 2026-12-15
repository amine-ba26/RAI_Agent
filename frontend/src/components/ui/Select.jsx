import { useId } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../utils/cn'

export default function Select({
  label,
  error,
  hint,
  options = [],
  children,
  className,
  containerClassName,
  id,
  ...props
}) {
  const generatedId = useId()
  const selectId = id || generatedId
  return (
    <div className={cn('w-full', containerClassName)}>
      {label ? (
        <label htmlFor={selectId} className="mb-1.5 block text-xs font-medium text-ink-700">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={selectId}
          className={cn(
            'focus-ring h-10 w-full appearance-none rounded-lg border border-ink-300 bg-white px-3 pr-9 text-sm text-ink-900 transition-colors hover:border-ink-400 focus:border-brand-500',
            error && 'border-rose-400',
            className,
          )}
          aria-invalid={Boolean(error)}
          {...props}
        >
          {children ||
            options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      </div>
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
    </div>
  )
}
