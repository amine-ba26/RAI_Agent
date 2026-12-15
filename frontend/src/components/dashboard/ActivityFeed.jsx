import { BriefcaseBusiness, FileText, MessagesSquare } from 'lucide-react'
import EmptyState from '../ui/EmptyState'
import Skeleton from '../ui/Skeleton'
import { relativeDate } from '../../utils/format'

const ICONS = {
  offre: BriefcaseBusiness,
  document: FileText,
  assistant: MessagesSquare,
}

export default function ActivityFeed({ items = [], loading = false }) {
  if (loading) {
    return (
      <div className="space-y-3 p-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!items.length) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title="Aucune activité récente"
        description="Créez une offre ou importez un CV pour commencer."
        className="py-10"
      />
    )
  }

  return (
    <ul className="divide-y divide-ink-100">
      {items.map((item, index) => {
        const Icon = ICONS[item.type] || BriefcaseBusiness
        return (
          <li key={`${item.label}-${index}`} className="flex items-start gap-3 px-4 py-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-ink-100 bg-ink-50 text-ink-500">
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-ink-800">{item.label}</p>
              <p className="mt-0.5 truncate text-[11px] text-ink-500">{item.detail}</p>
            </div>
            <span className="shrink-0 text-[10px] text-ink-400">{relativeDate(item.date)}</span>
          </li>
        )
      })}
    </ul>
  )
}
