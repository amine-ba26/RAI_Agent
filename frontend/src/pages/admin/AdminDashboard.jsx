import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BriefcaseBusiness,
  ClipboardCheck,
  ShieldCheck,
  UsersRound,
} from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import MetricCard from '../../components/dashboard/MetricCard'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { api } from '../../services/api'
import { formatDate } from '../../utils/format'

const ADMIN_ACTIONS = [
  {
    to: '/admin/recruiter-requests',
    title: 'Examiner les demandes recruteur',
    description: 'Vérifier les informations puis approuver ou refuser les accès.',
    icon: ClipboardCheck,
  },
  {
    to: '/admin/accounts',
    title: 'Gérer les comptes',
    description: 'Consulter les rôles et suspendre ou réactiver un compte.',
    icon: UsersRound,
  },
]

export default function AdminDashboard() {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setOverview(await api.adminOverview())
    } catch (loadError) {
      setError(loadError.message || 'Impossible de charger le tableau de bord administrateur.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Vue d'ensemble"
        description="Suivez les comptes de la plateforme et les demandes d'accès recruteur."
        actions={
          <Button variant="outline" onClick={load} loading={loading}>
            Actualiser
          </Button>
        }
      />

      {error ? (
        <Alert tone="danger" title="Données indisponibles">
          {error}
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            Réessayer
          </Button>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={UsersRound}
          label="Comptes"
          value={overview?.accounts_total ?? 0}
          hint="Tous les rôles"
          tone="brand"
          loading={loading}
        />
        <MetricCard
          icon={ShieldCheck}
          label="Candidats et recruteurs"
          value={`${overview?.candidate_accounts ?? 0} / ${overview?.recruiter_accounts ?? 0}`}
          hint="Comptes actifs ou suspendus"
          tone="sky"
          loading={loading}
        />
        <MetricCard
          icon={ClipboardCheck}
          label="Demandes recruteur"
          value={overview?.pending_recruiter_requests ?? 0}
          hint="En attente de décision"
          tone="amber"
          loading={loading}
        />
        <MetricCard
          icon={BriefcaseBusiness}
          label="Offres / candidatures"
          value={`${overview?.total_jobs ?? 0} / ${overview?.total_applications ?? 0}`}
          hint="Données de la plateforme"
          tone="violet"
          loading={loading}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {ADMIN_ACTIONS.map((action) => {
          const Icon = action.icon
          return (
            <Link
              key={action.to}
              to={action.to}
              className="focus-ring rounded-xl border border-ink-200 bg-white transition-colors hover:border-brand-200 hover:bg-brand-50/40"
            >
              <Card className="h-full border-0 shadow-none">
                <CardContent className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-ink-900">{action.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-500">
                      {action.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Offres récentes</CardTitle>
          </CardHeader>
          {loading ? (
            <CardContent><p className="text-sm text-ink-500">Chargement des offres…</p></CardContent>
          ) : overview?.recent_jobs?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left">
                <thead className="border-b border-ink-100 bg-ink-50/60 text-[10px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Offre</th>
                    <th className="px-4 py-3 font-semibold">Organisation</th>
                    <th className="px-4 py-3 font-semibold">Candidatures</th>
                    <th className="px-4 py-3 font-semibold">Créée le</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {overview.recent_jobs.map((job) => (
                    <tr key={job.id}>
                      <td className="px-4 py-3 text-sm font-medium text-ink-800">{job.title}</td>
                      <td className="px-4 py-3 text-sm text-ink-600">{job.organization}</td>
                      <td className="px-4 py-3 text-sm text-ink-600">{job.candidate_count}</td>
                      <td className="px-4 py-3 text-xs text-ink-500">{formatDate(job.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <CardContent><p className="text-sm text-ink-500">Aucune offre enregistrée.</p></CardContent>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Candidatures récentes</CardTitle>
          </CardHeader>
          {loading ? (
            <CardContent><p className="text-sm text-ink-500">Chargement des candidatures…</p></CardContent>
          ) : overview?.recent_applications?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left">
                <thead className="border-b border-ink-100 bg-ink-50/60 text-[10px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Candidat</th>
                    <th className="px-4 py-3 font-semibold">Offre</th>
                    <th className="px-4 py-3 font-semibold">Documents</th>
                    <th className="px-4 py-3 font-semibold">État</th>
                    <th className="px-4 py-3 font-semibold">Reçue le</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {overview.recent_applications.map((application) => (
                    <tr key={application.id}>
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-ink-800">
                          {application.display_name || application.candidate_reference}
                        </p>
                        <p className="font-mono text-[10px] text-ink-400">
                          {application.candidate_reference}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-sm text-ink-600">{application.job_title}</td>
                      <td className="px-4 py-3 text-sm text-ink-600">{application.document_count}</td>
                      <td className="px-4 py-3">
                        <Badge tone={application.application_status === 'accepted' ? 'success' : application.application_status === 'rejected' ? 'danger' : 'neutral'}>
                          {application.application_status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-500">
                        {formatDate(application.submitted_at || application.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <CardContent><p className="text-sm text-ink-500">Aucune candidature enregistrée.</p></CardContent>
          )}
        </Card>
      </div>

      <Alert tone="neutral" icon={ShieldCheck} title="Accès administrateur protégé">
        Les autorisations sont vérifiées par le backend à partir des métadonnées sécurisées
        Supabase. Les rôles envoyés par le navigateur ne donnent aucun privilège.
      </Alert>
    </div>
  )
}
