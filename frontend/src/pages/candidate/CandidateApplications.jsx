import { useCallback, useEffect, useState } from 'react'
import { Trash2, Undo2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api'
import { formatDate } from '../../utils/format'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmationDialog from '../../components/ui/ConfirmationDialog'
import { useToast } from '../../components/ui/Toast'

const statuses = {
  draft: ['Brouillon', 'neutral'],
  pending: ['Envoyée', 'warning'],
  submitted: ['Soumise', 'warning'],
  under_review: ['En examen', 'warning'],
  accepted: ['Acceptée', 'success'],
  rejected: ['Refusée', 'neutral'],
  withdrawn: ['Retirée', 'neutral'],
}

export default function CandidateApplications() {
  const toast = useToast()
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingAction, setPendingAction] = useState(null)
  const [actionInProgress, setActionInProgress] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setApplications(await api.listMyApplications())
    } catch (loadError) {
      setError(loadError.message || 'Impossible de charger vos candidatures.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const confirmAction = async () => {
    if (!pendingAction) return
    setActionInProgress(true)
    try {
      if (pendingAction.kind === 'delete') {
        await api.deleteCandidate(pendingAction.application.id)
        setApplications((current) =>
          current.filter((application) => application.id !== pendingAction.application.id),
        )
        toast.success('La candidature et ses données ont été supprimées.')
      } else {
        const updated = await api.withdrawApplication(pendingAction.application.id)
        setApplications((current) =>
          current.map((application) => (application.id === updated.id ? updated : application)),
        )
        toast.success('La candidature a été retirée.')
      }
      setPendingAction(null)
    } catch (actionError) {
      toast.error(actionError.message || 'Cette action n’a pas pu être effectuée.')
    } finally {
      setActionInProgress(false)
    }
  }

  return (
    <section>
      <h1 className="mt-1 text-2xl font-semibold text-ink-950">Mes candidatures</h1>
      <p className="mt-1 text-sm text-ink-500">
        Consultez le statut de vos dossiers ou retirez une candidature.
      </p>

      {error ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={load}>Réessayer</Button>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-6 h-40 animate-pulse rounded-xl bg-ink-100" />
      ) : applications.length === 0 && !error ? (
        <div className="mt-6 rounded-xl border border-dashed border-ink-300 bg-white px-5 py-12 text-center">
          <p className="text-sm font-medium text-ink-800">Vous n'avez pas encore de candidature.</p>
          <Link
            to="/candidate/offers"
            className="mt-2 inline-block text-sm font-medium text-brand-700 hover:text-brand-800"
          >
            Parcourir les offres
          </Link>
        </div>
      ) : applications.length ? (
        <div className="mt-6 overflow-x-auto rounded-xl border border-ink-200 bg-white shadow-sm">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-ink-100 bg-ink-50/60">
                <th scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-500">Offre</th>
                <th scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-500">Organisation</th>
                <th scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-500">Référence</th>
                <th scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-500">Statut</th>
                <th scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-500">Mise à jour</th>
                <th scope="col" className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wide text-ink-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {applications.map((application) => {
                const [label, tone] = statuses[application.application_status] || ['En cours', 'neutral']
                const canWithdraw = !['accepted', 'rejected', 'withdrawn', 'draft'].includes(
                  application.application_status,
                )
                return (
                  <tr key={application.id} className="transition-colors hover:bg-ink-50/70">
                    <td className="px-4 py-3 text-sm font-semibold text-ink-900">{application.job_title}</td>
                    <td className="px-4 py-3 text-sm text-ink-600">{application.job_organization}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-500">{application.candidate_reference}</td>
                    <td className="px-4 py-3"><Badge tone={tone}>{label}</Badge></td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-500">
                      {formatDate(application.updated_at || application.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {canWithdraw ? (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Undo2}
                            onClick={() => setPendingAction({ kind: 'withdraw', application })}
                          >
                            Retirer
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => setPendingAction({ kind: 'delete', application })}
                        >
                          Supprimer
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <ConfirmationDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmAction}
        loading={actionInProgress}
        title={pendingAction?.kind === 'delete' ? 'Supprimer cette candidature ?' : 'Retirer cette candidature ?'}
        description={pendingAction?.kind === 'delete'
          ? `La candidature « ${pendingAction.application.job_title} » et les documents associés seront supprimés définitivement.`
          : `La candidature « ${pendingAction?.application.job_title} » sera marquée comme retirée. Son dossier sera conservé.`}
        confirmLabel={pendingAction?.kind === 'delete' ? 'Supprimer définitivement' : 'Retirer'}
        danger={pendingAction?.kind === 'delete'}
      />
    </section>
  )
}
