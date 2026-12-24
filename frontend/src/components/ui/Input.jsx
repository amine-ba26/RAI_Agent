import { useId } from 'react'
import { cn } from '../../utils/cn'

export default function Input({
  label,
  error,
  hint,
  icon: Icon,
  rightElement,
  className,
  containerClassName,
  id,
  ...props
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  return (
    <div className={cn('w-full', containerClassName)}>
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-ink-700">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {Icon ? (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        ) : null}
        <input
          id={inputId}
          className={cn(
            'focus-ring h-10 w-full rounded-lg border border-ink-300 bg-white px-3 text-sm text-ink-900 placeholder:text-ink-400 transition-colors hover:border-ink-400 focus:border-brand-500',
            Icon && 'pl-9',
            rightElement && 'pr-10',
            error && 'border-rose-400 focus:border-rose-500 focus-visible:ring-rose-400',
            className,
          )}
          aria-invalid={Boolean(error)}
          {...props}
        />
        {rightElement ? (
          <div className="absolute right-1 top-1/2 -translate-y-1/2">{rightElement}</div>
        ) : null}
      </div>
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
    </div>
  )
}
