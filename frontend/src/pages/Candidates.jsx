import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  FileText,
  MoreHorizontal,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
  UsersRound,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'
import DataTable from '../components/ui/Table'
import Dropdown, { DropdownItem } from '../components/ui/Dropdown'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Select from '../components/ui/Select'
import { useToast } from '../components/ui/Toast'
import { api } from '../services/api'
import { CANDIDATE_STATUS, formatDate } from '../utils/format'

const APPLICATION_STATUS = {
  pending: { label: 'En cours', tone: 'warning' },
  accepted: { label: 'Acceptée', tone: 'success' },
  rejected: { label: 'Non retenue', tone: 'neutral' },
}

export default function Candidates() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const [jobs, setJobs] = useState([])
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [jobFilter, setJobFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [applicationStatusFilter, setApplicationStatusFilter] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [createJobId, setCreateJobId] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [creating, setCreating] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(null)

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

  useEffect(() => {
    if (searchParams.get('nouvelle') !== '1' || loading || !jobs.length) return
    setCreateJobId(jobFilter || jobs[0]?.id || '')
    setDisplayName('')
    setCreateOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('nouvelle')
    setSearchParams(next, { replace: true })
  }, [searchParams, loading, jobs, jobFilter, setSearchParams])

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
        if (statusFilter && candidate.processing_status !== statusFilter) return false
        if (
          applicationStatusFilter &&
          (candidate.application_status || 'pending') !== applicationStatusFilter
        ) return false
        return true
      }),
    [rows, jobFilter, statusFilter, applicationStatusFilter],
  )

  const openCreate = () => {
    setCreateJobId(jobFilter || jobs[0]?.id || '')
    setDisplayName('')
    setCreateOpen(true)
  }

  const createCandidate = async (event) => {
    event.preventDefault()
    if (!createJobId) {
      toast.error('Sélectionnez une offre pour créer une candidature.')
      return
    }
    setCreating(true)
    try {
      const candidate = await api.createCandidate(createJobId, {
        display_name: displayName.trim() || null,
      })
      toast.success(`La candidature ${candidate.candidate_reference} a été créée.`)
      setCreateOpen(false)
      navigate(`/candidatures/${candidate.id}`)
    } catch (err) {
      toast.error(err.message || 'La création de la candidature a échoué.')
    } finally {
      setCreating(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await api.deleteCandidate(pendingDelete.id)
      setCandidates((current) => current.filter((candidate) => candidate.id !== pendingDelete.id))
      toast.success('La candidature et ses documents ont été supprimés.')
      setPendingDelete(null)
    } catch (err) {
      toast.error(err.message || 'La suppression de la candidature a échoué.')
    } finally {
      setDeleting(false)
    }
  }

  const updateApplicationStatus = async (candidate, status) => {
    setUpdatingStatus(candidate.id)
    try {
      await api.updateCandidateStatus(candidate.id, status)
      setCandidates((current) =>
        current.map((item) =>
          item.id === candidate.id ? { ...item, application_status: status } : item,
        ),
      )
      toast.success(
        status === 'accepted'
          ? 'Candidature acceptée. Le statut est visible dans l’espace candidat.'
          : 'Candidature refusée. Le statut est visible dans l’espace candidat.',
      )
    } catch (err) {
      toast.error(err.message || 'La décision n’a pas pu être enregistrée.')
    } finally {
      setUpdatingStatus(null)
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
            to={`/candidatures/${candidate.id}`}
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
            to={`/offres/${candidate.job_id}`}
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
      key: 'processing_status',
      header: 'Statut de traitement',
      sortable: true,
      render: (candidate) => {
        const status = CANDIDATE_STATUS[candidate.processing_status] || CANDIDATE_STATUS.aucun_document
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
        <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
          <Dropdown
            trigger={
              <span className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700">
                <MoreHorizontal className="h-4 w-4" />
              </span>
            }
          >
            <DropdownItem icon={Eye} onClick={() => navigate(`/candidatures/${candidate.id}`)}>
              Consulter
            </DropdownItem>
            <DropdownItem
              icon={Sparkles}
              onClick={() => navigate(`/candidatures/${candidate.id}?analyse=1`)}
            >
              Lancer l'analyse
            </DropdownItem>
            <DropdownItem
              icon={CheckCircle2}
              onClick={() => updateApplicationStatus(candidate, 'accepted')}
              disabled={updatingStatus === candidate.id || candidate.application_status === 'accepted'}
            >
              Accepter la candidature
            </DropdownItem>
            <DropdownItem
              icon={XCircle}
              danger
              onClick={() => updateApplicationStatus(candidate, 'rejected')}
              disabled={updatingStatus === candidate.id || candidate.application_status === 'rejected'}
            >
              Refuser la candidature
            </DropdownItem>
            <DropdownItem icon={Trash2} danger onClick={() => setPendingDelete(candidate)}>
              Supprimer
            </DropdownItem>
          </Dropdown>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Gestion"
        title="Candidatures"
        description="Gérez les profils rattachés à vos offres et importez leurs documents."
        actions={
          <Button icon={Plus} onClick={openCreate} disabled={!jobs.length}>
            Nouvelle candidature
          </Button>
        }
      />

      {!loading && !jobs.length ? (
        <Alert tone="warning" icon={BriefcaseBusiness} title="Aucune offre disponible">
          Créez d'abord une offre d'emploi pour pouvoir enregistrer des candidatures.
          <div className="mt-3">
            <Link to="/offres/nouvelle">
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
        emptyDescription="Créez une candidature depuis une offre ou depuis cette page, puis importez un CV."
        emptyAction={
          jobs.length ? (
            <Button icon={Plus} onClick={openCreate}>
              Créer une candidature
            </Button>
          ) : (
            <Link to="/offres/nouvelle">
              <Button icon={Plus}>Créer une offre</Button>
            </Link>
          )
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
              aria-label="Filtrer par statut"
            >
              <option value="">Tous les statuts</option>
              {Object.entries(CANDIDATE_STATUS).map(([key, value]) => (
                <option key={key} value={key}>
                  {value.label}
                </option>
              ))}
            </Select>
            <Select
              value={applicationStatusFilter}
              onChange={(event) => setApplicationStatusFilter(event.target.value)}
              className="h-9 min-w-[160px]"
              aria-label="Filtrer par décision"
            >
              <option value="">Toutes les décisions</option>
              {Object.entries(APPLICATION_STATUS).map(([key, value]) => (
                <option key={key} value={key}>
                  {value.label}
                </option>
              ))}
            </Select>
          </>
        }
        activeFilterCount={
          (jobFilter ? 1 : 0) +
          (statusFilter ? 1 : 0) +
          (applicationStatusFilter ? 1 : 0)
        }
        onClearFilters={() => {
          setJobFilter('')
          setStatusFilter('')
          setApplicationStatusFilter('')
        }}
        onRowClick={(candidate) => navigate(`/candidatures/${candidate.id}`)}
        mobileRender={(candidate) => {
          const status = CANDIDATE_STATUS[candidate.processing_status] || CANDIDATE_STATUS.aucun_document
          return (
            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/candidatures/${candidate.id}`}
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
              <div className="mt-3 flex items-center gap-2">
                <Link to={`/candidatures/${candidate.id}`} className="flex-1">
                  <Button variant="outline" size="sm" icon={Eye} className="w-full">
                    Consulter
                  </Button>
                </Link>
                <Button
                  variant="soft"
                  size="sm"
                  icon={CheckCircle2}
                  disabled={updatingStatus === candidate.id || candidate.application_status === 'accepted'}
                  onClick={() => updateApplicationStatus(candidate, 'accepted')}
                >
                  Accepter
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={XCircle}
                  disabled={updatingStatus === candidate.id || candidate.application_status === 'rejected'}
                  onClick={() => updateApplicationStatus(candidate, 'rejected')}
                >
                  Refuser
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => setPendingDelete(candidate)}
                  aria-label="Supprimer la candidature"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )
        }}
      />

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Supprimer cette candidature ?"
        description={
          pendingDelete
            ? `La candidature ${pendingDelete.display_name || pendingDelete.candidate_reference} et ses ${pendingDelete.document_count} document(s) seront supprimés définitivement.`
            : ''
        }
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvelle candidature"
        description="Sélectionnez l'offre associée. Une référence interne sera générée automatiquement."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
              Annuler
            </Button>
            <Button onClick={createCandidate} loading={creating} disabled={!createJobId}>
              Créer la candidature
            </Button>
          </>
        }
      >
        <form onSubmit={createCandidate} className="space-y-4">
          <Select
            label="Offre d'emploi *"
            value={createJobId}
            onChange={(event) => setCreateJobId(event.target.value)}
          >
            <option value="">Sélectionner une offre</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} — {job.organization}
              </option>
            ))}
          </Select>
          <Input
            label="Nom d'affichage (facultatif)"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Ex. Candidat 1"
            maxLength={255}
            hint="Ce libellé reste interne et ne doit pas servir de critère d'évaluation."
          />
        </form>
      </Modal>
    </div>
  )
}
