import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  FileText,
  Plus,
  XCircle,
  UsersRound,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'
import DataTable from '../components/ui/Table'
import Select from '../components/ui/Select'
import { useToast } from '../components/ui/Toast'
import { api } from '../services/api'
import { formatDate } from '../utils/format'

const APPLICATION_STATUS = {
  draft: { label: 'Brouillon', tone: 'neutral' },
  pending: { label: 'En cours', tone: 'warning' },
  submitted: { label: 'Soumise', tone: 'warning' },
  under_review: { label: 'En examen', tone: 'warning' },
  accepted: { label: 'Acceptée', tone: 'success' },
  rejected: { label: 'Non retenue', tone: 'neutral' },
  withdrawn: { label: 'Retirée', tone: 'neutral' },
}

const TREATMENT_STATUS = {
  pending: { label: 'En attente', tone: 'warning' },
  accepted: { label: 'Documents traités', tone: 'success' },
  rejected: { label: 'Non retenue', tone: 'neutral' },
  withdrawn: { label: 'Retirée', tone: 'neutral' },
  draft: { label: 'Brouillon', tone: 'neutral' },
}

function getTreatmentStatus(candidate) {
  const applicationStatus = candidate.application_status || 'pending'
  const key = ['submitted', 'under_review'].includes(applicationStatus)
    ? 'pending'
    : applicationStatus
  return { key, ...(TREATMENT_STATUS[key] || TREATMENT_STATUS.pending) }
}

export default function Candidates() {
  const navigate = useNavigate()
  const toast = useToast()
  const [jobs, setJobs] = useState([])
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [jobFilter, setJobFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [updatingStatus, setUpdatingStatus] = useState(null)
  const [pendingDecision, setPendingDecision] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [jobData, candidateData] = await Promise.all([api.listJobs(), api.listCandidates()])
      setJobs(jobData)
      setCandidates(candidateData)
    } catch (err) {
      setError(err.message || 'Impossible de charger les candidatures.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const jobMap = useMemo(() => {
    const map = new Map()
    jobs.forEach((job) => map.set(job.id, job))
    return map
  }, [jobs])

  const rows = useMemo(
    () =>
      candidates.map((candidate) => {
        const job = jobMap.get(candidate.job_id)
        return {
          ...candidate,
          job_title: job?.title || 'Offre inconnue',
          job_organization: job?.organization || '',
        }
      }),
    [candidates, jobMap],
  )

  const filtered = useMemo(
    () =>
      rows.filter((candidate) => {
        if (jobFilter && candidate.job_id !== jobFilter) return false
        if (statusFilter && getTreatmentStatus(candidate).key !== statusFilter) return false
        return true
      }),
    [rows, jobFilter, statusFilter],
  )

  const updateApplicationStatus = async (candidate, status) => {
    setUpdatingStatus(candidate.id)
    try {
      await api.updateCandidateStatus(candidate.id, status)
      setCandidates((current) =>
        current.map((item) =>
          item.id === candidate.id ? { ...item, application_status: status } : item,
        ),
      )
      toast.success('La décision est enregistrée et le candidat sera notifié.')
      return true
    } catch (err) {
      toast.error(err.message || 'La décision n’a pas pu être enregistrée.')
      return false
    } finally {
      setUpdatingStatus(null)
    }
  }

  const confirmDecision = async () => {
    if (!pendingDecision) return
    const { candidate, status } = pendingDecision
    if (await updateApplicationStatus(candidate, status)) {
      setPendingDecision(null)
    }
  }

  const columns = [
    {
      key: 'display_name',
      header: 'Candidat',
      sortable: true,
      sortValue: (candidate) => candidate.display_name || candidate.candidate_reference,
      render: (candidate) => (
        <div className="min-w-0">
          <Link
            to={`/recruiter/applications/${candidate.id}`}
            onClick={(event) => event.stopPropagation()}
            className="line-clamp-1 text-sm font-medium text-ink-900 hover:text-brand-700"
          >
            {candidate.display_name || candidate.candidate_reference}
          </Link>
          <p className="mt-0.5 font-mono text-[10px] text-ink-400">
            {candidate.candidate_reference}
          </p>
        </div>
      ),
    },
    {
      key: 'job_title',
      header: 'Offre associée',
      sortable: true,
      render: (candidate) => (
        <div className="min-w-0">
          <Link
            to={`/recruiter/jobs/${candidate.job_id}`}
            onClick={(event) => event.stopPropagation()}
            className="line-clamp-1 text-xs font-medium text-ink-700 hover:text-brand-700"
          >
            {candidate.job_title}
          </Link>
          <p className="mt-0.5 text-[10px] text-ink-400">{candidate.job_organization}</p>
        </div>
      ),
    },
    {
      key: 'document_count',
      header: 'Documents',
      sortable: true,
      render: (candidate) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-600">
          <FileText className="h-3.5 w-3.5 text-ink-400" />
          {candidate.document_count}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: "Date d'import",
      sortable: true,
      sortValue: (candidate) => new Date(candidate.created_at).getTime(),
      render: (candidate) => (
        <span className="text-xs text-ink-600">{formatDate(candidate.created_at)}</span>
      ),
    },
    {
      key: 'treatment_status',
      header: 'Statut de traitement',
      sortable: true,
      sortValue: (candidate) => getTreatmentStatus(candidate).label,
      render: (candidate) => {
        const status = getTreatmentStatus(candidate)
        return <Badge tone={status.tone}>{status.label}</Badge>
      },
    },
    {
      key: 'application_status',
      header: 'Décision',
      sortable: true,
      render: (candidate) => {
        const status =
          APPLICATION_STATUS[candidate.application_status] || APPLICATION_STATUS.pending
        return <Badge tone={status.tone}>{status.label}</Badge>
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      headerClassName: 'text-right',
      className: 'text-right',
      render: (candidate) => (
        <div
          className="flex flex-wrap justify-end gap-1.5"
          onClick={(event) => event.stopPropagation()}
        >
          <Link
            to={`/recruiter/applications/${candidate.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <Button
              variant="outline"
              size="icon"
              icon={Eye}
              aria-label="Consulter la candidature"
              title="Consulter"
            />
          </Link>
          <Button
            variant="soft"
            size="icon"
            icon={CheckCircle2}
            onClick={() => setPendingDecision({ candidate, status: 'accepted' })}
            aria-label="Accepter la candidature"
            title="Accepter"
            disabled={
              updatingStatus === candidate.id ||
              ['accepted', 'rejected', 'withdrawn'].includes(candidate.application_status)
            }
          />
          <Button
            variant="outline"
            size="icon"
            icon={XCircle}
            onClick={() => setPendingDecision({ candidate, status: 'rejected' })}
            aria-label="Refuser la candidature"
            title="Refuser"
            className="text-rose-700 hover:border-rose-300 hover:bg-rose-50"
            disabled={
              updatingStatus === candidate.id ||
              ['accepted', 'rejected', 'withdrawn'].includes(candidate.application_status)
            }
          />
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Gestion"
        title="Candidatures"
        description="Consultez les candidatures reçues et prenez une décision pour chaque profil."
      />

      {!loading && !jobs.length ? (
        <Alert tone="warning" icon={BriefcaseBusiness} title="Aucune offre disponible">
          Créez d'abord une offre d'emploi pour pouvoir enregistrer des candidatures.
          <div className="mt-3">
            <Link to="/recruiter/jobs/new">
              <Button size="sm" icon={Plus}>
                Créer une offre
              </Button>
            </Link>
          </div>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={load}
        searchPlaceholder="Rechercher un candidat ou une offre…"
        searchKeys={['candidate_reference', 'display_name', 'job_title', 'job_organization']}
        emptyIcon={UsersRound}
        emptyTitle="Aucune candidature"
        emptyDescription="Les candidatures envoyées par les candidats avec un CV apparaîtront ici."
        emptyAction={
          !jobs.length ? (
            <Link to="/recruiter/jobs/new">
              <Button icon={Plus}>Créer une offre</Button>
            </Link>
          ) : null
        }
        filters={
          <>
            <Select
              value={jobFilter}
              onChange={(event) => setJobFilter(event.target.value)}
              className="h-9 min-w-[160px]"
              aria-label="Filtrer par offre"
            >
              <option value="">Toutes les offres</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-9 min-w-[160px]"
              aria-label="Filtrer par statut de traitement"
            >
              <option value="">Tous les statuts</option>
              {Object.entries(TREATMENT_STATUS).map(([key, value]) => (
                <option key={key} value={key}>
                  {value.label}
                </option>
              ))}
            </Select>
          </>
        }
        activeFilterCount={(jobFilter ? 1 : 0) + (statusFilter ? 1 : 0)}
        onClearFilters={() => {
          setJobFilter('')
          setStatusFilter('')
        }}
        onRowClick={(candidate) => navigate(`/recruiter/applications/${candidate.id}`)}
        mobileRender={(candidate) => {
          const status = getTreatmentStatus(candidate)
          return (
            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/recruiter/applications/${candidate.id}`}
                    className="line-clamp-1 text-sm font-semibold text-ink-900"
                  >
                    {candidate.display_name || candidate.candidate_reference}
                  </Link>
                  <p className="mt-1 line-clamp-1 text-[11px] text-ink-500">
                    {candidate.candidate_reference} · {candidate.job_title}
                  </p>
                </div>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <div className="mt-3 flex items-center gap-4 text-[11px] text-ink-500">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3 w-3" /> {candidate.document_count} document(s)
                </span>
                <span>{formatDate(candidate.created_at)}</span>
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <Link to={`/recruiter/applications/${candidate.id}`}>
                  <Button
                    variant="outline"
                    size="icon"
                    icon={Eye}
                    aria-label="Consulter la candidature"
                    title="Consulter"
                  />
                </Link>
                <Button
                  variant="soft"
                  size="icon"
                  icon={CheckCircle2}
                  onClick={() => setPendingDecision({ candidate, status: 'accepted' })}
                  aria-label="Accepter la candidature"
                  title="Accepter"
                  disabled={
                    updatingStatus === candidate.id ||
                    ['accepted', 'rejected', 'withdrawn'].includes(candidate.application_status)
                  }
                />
                <Button
                  variant="outline"
                  size="icon"
                  icon={XCircle}
                  onClick={() => setPendingDecision({ candidate, status: 'rejected' })}
                  aria-label="Refuser la candidature"
                  title="Refuser"
                  className="text-rose-700 hover:border-rose-300 hover:bg-rose-50"
                  disabled={
                    updatingStatus === candidate.id ||
                    ['accepted', 'rejected', 'withdrawn'].includes(candidate.application_status)
                  }
                />
              </div>
            </div>
          )
        }}
      />

      <ConfirmationDialog
        open={Boolean(pendingDecision)}
        onClose={() => setPendingDecision(null)}
        onConfirm={confirmDecision}
        loading={Boolean(updatingStatus)}
        title={pendingDecision?.status === 'accepted' ? 'Confirmer l’acceptation ?' : 'Confirmer le refus ?'}
        description={pendingDecision
          ? `Confirmez votre décision pour ${pendingDecision.candidate.display_name || pendingDecision.candidate.candidate_reference}.`
          : ''}
        confirmLabel={pendingDecision?.status === 'accepted' ? 'Accepter' : 'Refuser'}
        danger={pendingDecision?.status === 'rejected'}
      />
    </div>
  )
}
