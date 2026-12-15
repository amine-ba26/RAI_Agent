import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import PrincipleCard from '../components/responsible-ai/PrincipleCard'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import Skeleton from '../components/ui/Skeleton'
import { api } from '../services/api'
import { HUMAN_VALIDATION_MESSAGE, HUMAN_VALIDATION_REQUIRED, RAI_PRINCIPLES } from '../utils/constants'

const SAFEGUARDS = [
  { key: 'automatic_ranking', label: 'Classement automatique des candidats', expected: false },
  { key: 'automatic_scoring', label: 'Score ou note de candidat', expected: false },
  { key: 'automatic_decision', label: 'Décision automatisée', expected: false },
  { key: 'human_validation_required', label: 'Validation humaine obligatoire', expected: true },
  { key: 'sensitive_criteria_blocked', label: 'Critères sensibles bloqués', expected: true },
]

const LIMITS = [
  "La détection de critères interdits repose sur des expressions régulières : elle ne constitue pas une évaluation complète d'équité.",
  'Le masquage des coordonnées ne garantit pas une anonymisation complète.',
  "L'assistant peut produire des erreurs, des omissions ou des ambiguïtés.",
  'Les citations sont vérifiées, mais la vérification du document original reste nécessaire.',
  "Les PDF scannés sans couche texte ne sont pas pris en charge.",
  "Aucune conformité juridique ni équité parfaite n'est certifiée par ce prototype académique.",
]

const NOT_DONE = [
  'Classer les candidats par pertinence.',
  'Attribuer un score, une note ou un pourcentage de réussite.',
  "Recommander l'acceptation, le rejet ou la présélection.",
  'Prédire la performance, la personnalité ou les émotions.',
  "Utiliser le nom, la photo, l'âge, le genre, l'origine ou tout autre attribut protégé.",
]

export default function ResponsibleAI() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setDashboard(await api.dashboard())
    } catch (err) {
      setError(err.message || "Impossible de charger les indicateurs d'IA responsable.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const safeguards = dashboard?.responsible_ai || {}

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Principes et garanties"
        title="IA responsable"
        description="Découvrez les garde-fous mis en place, les limites connues et le rôle de la validation humaine."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={load} loading={loading}>
            Actualiser
          </Button>
        }
      />

      <Alert tone="warning" icon={ShieldCheck} title={HUMAN_VALIDATION_REQUIRED}>
        {HUMAN_VALIDATION_MESSAGE}
      </Alert>

      {error ? (
        <Alert tone="danger" title="Chargement partiel">
          {error}
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            Réessayer
          </Button>
        </Alert>
      ) : null}

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">Principes appliqués</h2>
          <p className="text-[11px] text-ink-500">
            Ces principes guident la recherche documentaire, les analyses et l'assistant.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {RAI_PRINCIPLES.map((principle) => (
            <PrincipleCard key={principle.key} {...principle} />
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Garde-fous actifs</CardTitle>
          </CardHeader>
          <CardContent>
            {loading && !dashboard ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {SAFEGUARDS.map((safeguard) => {
                  const value = safeguards[safeguard.key]
                  const safe = value === safeguard.expected
                  return (
                    <div
                      key={safeguard.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2.5"
                    >
                      <span className="flex items-start gap-2 text-[11px] leading-relaxed text-ink-600">
                        {safe ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                        )}
                        {safeguard.label}
                      </span>
                      <Badge tone={safe ? 'success' : 'danger'}>
                        {safeguard.expected
                          ? value
                            ? 'Actif'
                            : 'Absent'
                          : value
                            ? 'Actif'
                            : 'Désactivé'}
                      </Badge>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50 px-3 py-2.5 text-[10px] leading-relaxed text-brand-800">
              <p className="flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" /> Une protection, pas une garantie absolue.
              </p>
              <p className="mt-1">
                Ces garde-fous réduisent certains risques mais ne garantissent ni une équité parfaite,
                ni une absence totale de biais, ni une conformité juridique.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Supervision humaine</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-start gap-2.5">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <p className="text-[11px] leading-relaxed text-ink-600">
                Chaque analyse et chaque réponse de l'assistant rappelle qu'aucune décision de
                recrutement n'est prise par la machine.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <p className="text-[11px] leading-relaxed text-ink-600">
                Les documents sont accessibles dans les espaces autorisés et peuvent être supprimés
                par le recruteur responsable.
              </p>
            </div>
            <div className="rounded-xl border border-ink-200 bg-ink-50 px-3 py-2.5 text-[10px] leading-relaxed text-ink-600">
              <p className="font-semibold text-ink-800">Prototype académique</p>
              <p className="mt-1">
                Cette application n'a pas été certifiée pour un usage de recrutement en production.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ce que le système ne fait pas</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {NOT_DONE.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-[11px] leading-relaxed text-ink-600"
                >
                  <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Limites reconnues</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {LIMITS.map((limit) => (
                <li
                  key={limit}
                  className="flex items-start gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-[11px] leading-relaxed text-ink-600"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                  {limit}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
