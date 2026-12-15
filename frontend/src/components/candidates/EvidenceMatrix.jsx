import { AlertTriangle, CheckCircle2, CircleHelp, Quote, ShieldCheck } from 'lucide-react'
import Badge from '../ui/Badge'
import { Card } from '../ui/Card'
import { EVIDENCE_STATUS } from '../../utils/format'
import { cn } from '../../utils/cn'

const SUMMARY = [
  {
    key: 'EVIDENCE_FOUND',
    label: 'Preuves trouvées',
    icon: CheckCircle2,
    className: 'border-emerald-100 bg-emerald-50 text-emerald-700',
  },
  {
    key: 'UNCERTAIN',
    label: 'Incertains',
    icon: CircleHelp,
    className: 'border-amber-100 bg-amber-50 text-amber-700',
  },
  {
    key: 'NOT_MENTIONED',
    label: 'Non mentionnés',
    icon: AlertTriangle,
    className: 'border-ink-200 bg-ink-50 text-ink-600',
  },
]

export default function EvidenceMatrix({ analysis }) {
  if (!analysis) return null

  const criteria = analysis.criteria_analysis || []
  const counts = criteria.reduce((accumulator, item) => {
    accumulator[item.status] = (accumulator[item.status] || 0) + 1
    return accumulator
  }, {})

  if (!criteria.length) {
    return (
      <div className="rounded-xl border border-ink-200 bg-ink-50 px-4 py-6 text-center text-xs text-ink-500">
        Aucun critère professionnel n'est défini pour cette offre. Ajoutez des critères pour lancer une
        analyse documentaire.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {SUMMARY.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.key} className={cn('rounded-xl border px-4 py-3', item.className)}>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide">
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </div>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {counts[item.key] || 0}
              </p>
            </div>
          )
        })}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-900">
        <p className="flex items-center gap-1.5 font-semibold">
          <ShieldCheck className="h-3.5 w-3.5" /> Validation humaine requise
        </p>
        <p className="mt-1">
          « Non mentionné » signifie uniquement qu'aucune preuve explicite n'a été retrouvée dans les
          documents disponibles. Cela ne constitue pas une évaluation négative du candidat.
        </p>
      </div>

      <div className="space-y-3">
        {criteria.map((item, index) => {
          const status = EVIDENCE_STATUS[item.status] || EVIDENCE_STATUS.NOT_MENTIONED
          return (
            <Card key={`${item.criterion}-${index}`} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-4 py-3">
                <p className="text-sm font-semibold text-ink-900">{item.criterion}</p>
                <Badge tone={status.tone} dot>
                  {status.label}
                </Badge>
              </div>
              <div className="space-y-3 px-4 py-3">
                {item.evidence ? (
                  <blockquote className="rounded-lg border-l-2 border-brand-400 bg-ink-50/70 px-3 py-2 text-xs leading-relaxed text-ink-700">
                    <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                      <Quote className="h-3 w-3" /> Citation
                    </span>
                    {item.evidence}
                  </blockquote>
                ) : null}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-ink-500">
                  <span>Source : {item.source || 'Aucune source'}</span>
                  <span>{item.page_label || 'Page non disponible'}</span>
                </div>
                <p className="text-[11px] leading-relaxed text-ink-500">{item.explanation}</p>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
