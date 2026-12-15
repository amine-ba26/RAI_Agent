import { Card } from '../ui/Card'
import Skeleton from '../ui/Skeleton'
import { cn } from '../../utils/cn'

const TONES = {
  brand: 'bg-brand-50 text-brand-700 border-brand-100',
  sky: 'bg-sky-50 text-sky-700 border-sky-100',
  amber: 'bg-amber-50 text-amber-700 border-amber-100',
  violet: 'bg-violet-50 text-violet-700 border-violet-100',
  ink: 'bg-ink-50 text-ink-700 border-ink-200',
}

export default function MetricCard({ icon: Icon, label, value, hint, tone = 'brand', loading = false }) {
  return (
    <Card className="p-5" hover>
      <div className="flex items-start justify-between gap-3">
        <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl border', TONES[tone])}>
          <Icon className="h-[18px] w-[18px]" />
        </div>
        {loading ? <Skeleton className="h-3 w-16" /> : hint ? <span className="text-[10px] font-medium uppercase tracking-wide text-ink-400">{hint}</span> : null}
      </div>
      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-7 w-20" />
        ) : (
          <p className="text-2xl font-semibold tracking-tight text-ink-900">{value}</p>
        )}
        <p className="mt-1 text-xs font-medium text-ink-500">{label}</p>
      </div>
    </Card>
  )
}
