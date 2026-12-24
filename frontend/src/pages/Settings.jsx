import { Link, useOutletContext } from 'react-router-dom'
import {
  Check,
  ArrowRight,
  LayoutPanelLeft,
  Lock,
  ShieldCheck,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import Button from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { cn } from '../utils/cn'

function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-ink-100 py-4 last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink-900">{label}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'focus-ring relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-brand-600' : 'bg-ink-200',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-[22px]' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  )
}

export default function Settings() {
  const { collapsed, toggleCollapse } = useOutletContext()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Préférences"
        title="Paramètres"
        description="Personnalisez votre espace de travail et consultez les principes d'utilisation."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Navigation</CardTitle>
          </CardHeader>
          <CardContent>
            <Toggle
              checked={collapsed}
              onChange={toggleCollapse}
              label="Menu latéral compact"
              description="Réduire le menu pour afficher davantage d'espace de travail."
            />
            <div className="flex items-start gap-2.5 rounded-xl border border-ink-200 bg-ink-50/60 p-3">
              <LayoutPanelLeft className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <p className="text-[11px] leading-relaxed text-ink-600">
                Le menu compact conserve les icônes et affiche le nom de chaque section au survol.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Confidentialité</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <div>
                <p className="text-sm font-medium text-ink-900">Utilisation des documents</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">
                  Les CV sont accessibles aux recruteurs autorisés. Les extraits utiles aux réponses
                  de l’assistant peuvent être transmis au service d’IA configuré.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <div>
                <p className="text-sm font-medium text-ink-900">Suppression définitive</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">
                  Vous pouvez supprimer une offre, une candidature ou un document à tout moment.
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-ink-200 bg-ink-50/60 p-3 text-[11px] leading-relaxed text-ink-600">
              Les coordonnées visibles dans les documents sont masquées automatiquement. Cette
              protection ne garantit pas une anonymisation complète.
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Utilisation responsable</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <div>
              <p className="text-sm font-medium text-ink-900">La décision reste humaine</p>
              <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-ink-500">
                L'application ne classe, ne note et ne recommande aucun candidat. Toute décision
                d’accepter ou de refuser une candidature est prise par un recruteur humain.
              </p>
            </div>
          </div>
          <Link to="/recruiter/responsible-ai" className="shrink-0">
            <Button variant="outline" size="sm" icon={ArrowRight}>
              Voir les principes
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
