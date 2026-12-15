import { cn } from '../../utils/cn'

export default function Tooltip({ label, children, className, side = 'top' }) {
  const positions = {
    top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
    bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
    left: 'right-full top-1/2 mr-2 -translate-y-1/2',
    right: 'left-full top-1/2 ml-2 -translate-y-1/2',
  }
  return (
    <span className={cn('group relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-40 w-max max-w-[220px] rounded-md bg-ink-900 px-2 py-1 text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100',
          positions[side] || positions.top,
        )}
      >
        {label}
      </span>
    </span>
  )
}
