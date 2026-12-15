import { cn } from '../../utils/cn'

const TONES = {
  neutral: 'border-ink-200 bg-ink-50 text-ink-600',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-700',
  danger: 'border-rose-200 bg-rose-50 text-rose-700',
  info: 'border-sky-200 bg-sky-50 text-sky-700',
  brand: 'border-brand-200 bg-brand-50 text-brand-700',
}

export default function Badge({ children, tone = 'neutral', className, dot = false, icon: Icon }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5',
        TONES[tone] || TONES.neutral,
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" /> : null}
      {Icon ? <Icon className="h-3 w-3" /> : null}
      {children}
    </span>
  )
}
