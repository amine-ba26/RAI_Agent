import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '../../utils/cn'

const TONES = {
  info: {
    wrapper: 'border-sky-200 bg-sky-50 text-sky-900',
    icon: Info,
    iconColor: 'text-sky-600',
  },
  success: {
    wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  warning: {
    wrapper: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  danger: {
    wrapper: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: XCircle,
    iconColor: 'text-rose-600',
  },
  neutral: {
    wrapper: 'border-ink-200 bg-ink-50 text-ink-700',
    icon: Info,
    iconColor: 'text-ink-500',
  },
}

export default function Alert({ tone = 'info', title, children, className, icon: CustomIcon }) {
  const config = TONES[tone] || TONES.info
  const Icon = CustomIcon || config.icon
  return (
    <div className={cn('flex gap-3 rounded-xl border px-4 py-3 text-sm', config.wrapper, className)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', config.iconColor)} />
      <div className="min-w-0">
        {title ? <p className="text-xs font-semibold uppercase tracking-wide">{title}</p> : null}
        <div className={cn('text-xs leading-relaxed', title && 'mt-1')}>{children}</div>
      </div>
    </div>
  )
}
