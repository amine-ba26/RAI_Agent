import { useId } from 'react'
import { cn } from '../../utils/cn'

export default function Textarea({
  label,
  error,
  hint,
  className,
  containerClassName,
  id,
  rows = 4,
  ...props
}) {
  const generatedId = useId()
  const textareaId = id || generatedId
  return (
    <div className={cn('w-full', containerClassName)}>
      {label ? (
        <label htmlFor={textareaId} className="mb-1.5 block text-xs font-medium text-ink-700">
          {label}
        </label>
      ) : null}
      <textarea
        id={textareaId}
        rows={rows}
        className={cn(
          'focus-ring w-full resize-y rounded-lg border border-ink-300 bg-white px-3 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 transition-colors hover:border-ink-400 focus:border-brand-500',
          error && 'border-rose-400',
          className,
        )}
        aria-invalid={Boolean(error)}
        {...props}
      />
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
    </div>
  )
}
