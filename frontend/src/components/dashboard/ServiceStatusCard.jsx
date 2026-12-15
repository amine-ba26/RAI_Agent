import { cn } from '../../utils/cn'
import Badge from '../ui/Badge'
import { Card } from '../ui/Card'

export default function ServiceStatusCard({ icon: Icon, title, status, description, ok, meta }) {
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
            ok ? 'border-emerald-100 bg-emerald-50 text-emerald-600' : 'border-amber-100 bg-amber-50 text-amber-600',
          )}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-ink-800">{title}</p>
            <Badge tone={ok ? 'success' : 'warning'} dot>
              {status}
            </Badge>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-500">{description}</p>
          {meta ? <p className="mt-1.5 truncate font-mono text-[10px] text-ink-400">{meta}</p> : null}
        </div>
      </div>
    </Card>
  )
}
