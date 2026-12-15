import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BriefcaseBusiness,
  FileCheck2,
  FileText,
  MessagesSquare,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UsersRound,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import MetricCard from '../components/dashboard/MetricCard'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import Skeleton from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import { api } from '../services/api'
import { CANDIDATE_STATUS, JOB_STATUS, formatDate } from '../utils/format'

const QUICK_ACTIONS = [
  {
    label: 'Créer une offre',
    description: 'Définir un poste et ses critères professionnels.',
    to: '/offres/nouvelle',
    icon: Plus,
  },
  {
    label: 'Ajouter une candidature',
    description: 'Rattacher un profil à une offre existante.',
    to: '/candidatures?nouvelle=1',
    icon: UsersRound,
  },
  {
    label: "Interroger l'assistant",
    description: 'Rechercher une information dans les CV.',
    to: '/assistant',
    icon: MessagesSquare,
  },
  {
    label: 'Consulter les garde-fous',
    description: 'Comprendre les limites et la validation humaine.',
    to: '/ia-responsable',
    icon: ShieldCheck,
  },
]

export default function Dashboard() {
  const navigate = useNavigate()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await api.dashboard())
    } catch (err) {
      setError(err.message || 'Impossible de charger le tableau de bord.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      if (pendingDelete.type === 'job') {
        await api.deleteJob(pendingDelete.item.id)
        toast.success("L'offre et ses données associées ont été supprimées.")
      } else {
        await api.deleteCandidate(pendingDelete.item.id)
        toast.success('La candidature et ses documents ont été supprimés.')
      }
      setPendingDelete(null)
      await load()
    } catch (err) {
      toast.error(err.message || 'La suppression a échoué.')
    } finally {
      setDeleting(false)
    }
  }

  const metrics = data?.metrics || {}
  const recentJobs = data?.recent_jobs || []
  const recentCandidates = data?.recent_candidates || []

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vue d'ensemble"
        title="Tableau de bord"
        description="Retrouvez vos offres, vos candidatures et l'activité récente de votre espace de recrutement."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={load} loading={loading}>
              Actualiser
            </Button>
            <Link to="/offres/nouvelle">
              <Button icon={Plus}>Nouvelle offre</Button>
            </Link>
          </>
        }
      />

      <Alert tone="neutral" icon={ShieldCheck} title="Décision humaine">
        ResponsibleRecruit AI organise des preuves documentaires pour vous faire gagner du temps. Aucun
        candidat n'est classé, noté ou recommandé automatiquement.
      </Alert>

      {error ? (
        <Alert tone="danger" title="Chargement impossible">
          {error}
          <Button variant="outline" size="sm" className="mt-2" onClick={load}>
            Réessayer
          </Button>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={BriefcaseBusiness}
          label="Offres d'emploi"
          value={metrics.total_jobs ?? 0}
          hint="Toutes les offres"
          tone="brand"
          loading={loading}
        />
        <MetricCard
          icon={UsersRound}
          label="Candidatures"
          value={metrics.total_candidates ?? 0}
          hint="Profils enregistrés"
          tone="sky"
          loading={loading}
        />
        <MetricCard
          icon={FileCheck2}
          label="CV traités"
          value={`${metrics.processed_documents ?? 0}/${metrics.total_documents ?? 0}`}
          hint="Documents disponibles"
          tone="violet"
          loading={loading}
        />
        <MetricCard
          icon={MessagesSquare}
          label="Échanges assistant"
          value={metrics.total_conversations ?? 0}
          hint="Questions posées"
          tone="amber"
          loading={loading}
        />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-ink-900">Actions rapides</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.label}
                to={action.to}
                className="focus-ring group rounded-xl border border-ink-200 bg-white p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 group-hover:bg-white">
                  <Icon className="h-4 w-4" />
                </span>
                <p className="mt-3 text-sm font-semibold text-ink-900">{action.label}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-500">{action.description}</p>
              </Link>
            )
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            action={
              <Link to="/offres" className="text-xs font-medium text-brand-700 hover:text-brand-800">
                Tout voir
              </Link>
            }
          >
            <CardTitle>Offres récentes</CardTitle>
          </CardHeader>
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : recentJobs.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-y border-ink-100 bg-ink-50/60 text-[10px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Offre</th>
                    <th className="px-4 py-2 font-semibold">Organisation</th>
                    <th className="px-4 py-2 font-semibold">Candidatures</th>
                    <th className="px-4 py-2 font-semibold">Statut</th>
                    <th className="px-4 py-2 font-semibold">Créée le</th>
                    <th className="px-4 py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {recentJobs.map((job) => {
                    const status = JOB_STATUS[job.status] || JOB_STATUS.ouverte
                    return (
                      <tr key={job.id} className="hover:bg-ink-50/60">
                        <td className="px-4 py-3">
                          <Link
                            to={`/offres/${job.id}`}
                            className="line-clamp-1 text-xs font-semibold text-ink-800 hover:text-brand-700"
                          >
                            {job.title}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="line-clamp-1 text-[11px] text-ink-600">{job.organization}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-600">
                          {job.candidate_count ?? 0}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={status.tone}>{status.label}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[11px] text-ink-500">
                          {formatDate(job.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => navigate(`/offres/${job.id}`)}
                              className="focus-ring rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                              aria-label={`Consulter ${job.title}`}
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/offres/${job.id}/modifier`)}
                              className="focus-ring rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                              aria-label={`Modifier ${job.title}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete({ type: 'job', item: job })}
                              className="focus-ring rounded-lg p-1.5 text-ink-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Supprimer ${job.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={BriefcaseBusiness}
              title="Aucune offre"
              description="Créez votre première offre pour organiser vos candidatures."
              action={
                <Link to="/offres/nouvelle">
                  <Button icon={Plus} size="sm">
                    Créer une offre
                  </Button>
                </Link>
              }
            />
          )}
        </Card>

        <Card>
          <CardHeader
            action={
              <Link
                to="/candidatures"
                className="text-xs font-medium text-brand-700 hover:text-brand-800"
              >
                Tout voir
              </Link>
            }
          >
            <CardTitle>Candidatures récentes</CardTitle>
          </CardHeader>
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : recentCandidates.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-y border-ink-100 bg-ink-50/60 text-[10px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Candidat</th>
                    <th className="px-4 py-2 font-semibold">Offre</th>
                    <th className="px-4 py-2 font-semibold">CV</th>
                    <th className="px-4 py-2 font-semibold">Statut</th>
                    <th className="px-4 py-2 font-semibold">Créé le</th>
                    <th className="px-4 py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {recentCandidates.map((candidate) => {
                    const status =
                      CANDIDATE_STATUS[candidate.processing_status] || CANDIDATE_STATUS.aucun_document
                    return (
                      <tr key={candidate.id} className="hover:bg-ink-50/60">
                        <td className="px-4 py-3">
                          <Link
                            to={`/candidatures/${candidate.id}`}
                            className="line-clamp-1 text-xs font-semibold text-ink-800 hover:text-brand-700"
                          >
                            {candidate.display_name || candidate.candidate_reference}
                          </Link>
                          <p className="mt-0.5 font-mono text-[10px] text-ink-400">
                            {candidate.candidate_reference}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="line-clamp-1 text-[11px] text-ink-600">
                            {candidate.job_title}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-600">
                          <span className="inline-flex items-center gap-1">
                            <FileText className="h-3 w-3 text-ink-400" />
                            {candidate.document_count ?? 0}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={status.tone}>{status.label}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[11px] text-ink-500">
                          {formatDate(candidate.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              to={`/candidatures/${candidate.id}`}
                              className="focus-ring rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                              aria-label="Ouvrir le profil"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                            <Link
                              to={`/candidatures/${candidate.id}#documents`}
                              className="focus-ring rounded-lg p-1.5 text-ink-400 hover:bg-brand-50 hover:text-brand-700"
                              aria-label="Voir les documents"
                            >
                              <FileText className="h-3.5 w-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => setPendingDelete({ type: 'candidate', item: candidate })}
                              className="focus-ring rounded-lg p-1.5 text-ink-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Supprimer la candidature"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={UsersRound}
              title="Aucune candidature"
              description="Ajoutez une candidature à une offre pour importer un CV."
              action={
                <Link to="/candidatures?nouvelle=1">
                  <Button icon={Plus} size="sm">
                    Ajouter une candidature
                  </Button>
                </Link>
              }
            />
          )}
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">Vos décisions restent humaines</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">
                Les analyses et réponses de l'assistant sont des aides documentaires. Vérifiez toujours
                les informations dans les documents originaux.
              </p>
            </div>
          </div>
          <Link to="/ia-responsable" className="shrink-0">
            <Button variant="outline" size="sm">
              En savoir plus
            </Button>
          </Link>
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={pendingDelete?.type === 'job' ? "Supprimer cette offre ?" : 'Supprimer cette candidature ?'}
        description={
          pendingDelete?.type === 'job'
            ? `L'offre « ${pendingDelete.item.title} » et toutes ses candidatures seront supprimées définitivement.`
            : pendingDelete
              ? `La candidature ${pendingDelete.item.display_name || pendingDelete.item.candidate_reference} et ses documents seront supprimés définitivement.`
              : ''
        }
      />
    </div>
  )
}
