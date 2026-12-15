import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react'
import Badge from '../ui/Badge'

const INDICATORS = [
  { key: 'automatic_ranking', label: 'Classement automatique', expected: false },
  { key: 'automatic_scoring', label: 'Score de candidat', expected: false },
  { key: 'automatic_decision', label: 'Décision automatisée', expected: false },
  { key: 'human_validation_required', label: 'Validation humaine requise', expected: true },
  { key: 'sensitive_criteria_blocked', label: 'Critères sensibles bloqués', expected: true },
]

export default function ResponsibleAIPanel({ data = {} }) {
  return (
    <div className="space-y-2.5 p-4">
      {INDICATORS.map((indicator) => {
        const value = data[indicator.key]
        const isSafe = value === indicator.expected
        return (
          <div key={indicator.key} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs text-ink-600">
              {isSafe ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-rose-600" />
              )}
              {indicator.label}
            </span>
            <Badge tone={isSafe ? 'success' : 'danger'}>
              {indicator.expected ? (value ? 'Actif' : 'Absent') : value ? 'Actif' : 'Désactivé'}
            </Badge>
          </div>
        )
      })}
      <div className="mt-3 flex items-start gap-2 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-[10px] leading-relaxed text-brand-800">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Ces garde-fous réduisent les risques mais ne garantissent ni une équité parfaite ni une conformité
        juridique.
      </div>
    </div>
  )
}
