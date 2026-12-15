import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BriefcaseBusiness,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  UsersRound,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'
import DataTable from '../components/ui/Table'
import Dropdown, { DropdownItem } from '../components/ui/Dropdown'
import Select from '../components/ui/Select'
import { useToast } from '../components/ui/Toast'
import { api } from '../services/api'
import { JOB_STATUS, formatDate } from '../utils/format'

export default function Jobs() {
  const navigate = useNavigate()
  const toast = useToast()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.listJobs()
      setJobs(data)
    } catch (err) {
      setError(err.message || 'Impossible de charger les offres.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(
    () => (statusFilter ? jobs.filter((job) => job.status === statusFilter) : jobs),
    [jobs, statusFilter],
  )

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await api.deleteJob(pendingDelete.id)
      setJobs((current) => current.filter((job) => job.id !== pendingDelete.id))
      toast.success("L'offre et ses données associées ont été supprimées.")
      setPendingDelete(null)
    } catch (err) {
      toast.error(err.message || "La suppression de l'offre a échoué.")
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: 'title',
      header: 'Intitulé du poste',
      sortable: true,
      render: (job) => (
        <Link
          to={`/offres/${job.id}`}
          onClick={(event) => event.stopPropagation()}
          className="line-clamp-1 text-sm font-medium text-ink-900 hover:text-brand-700"
        >
          {job.title}
        </Link>
      ),
    },
    {
      key: 'organization',
      header: 'Organisation',
      sortable: true,
      render: (job) => (
        <span className="line-clamp-1 text-xs text-ink-600">{job.organization || '—'}</span>
      ),
    },
    {
      key: 'candidate_count',
      header: 'Candidatures',
      sortable: true,
      sortValue: (job) => job.candidate_count,
      render: (job) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-600">
          <UsersRound className="h-3.5 w-3.5 text-ink-400" />
          {job.candidate_count}
        </span>
      ),
    },
    {
      key: 'document_count',
      header: 'Documents',
      sortable: true,
      sortValue: (job) => job.document_count,
      render: (job) => <span className="text-xs text-ink-600">{job.document_count}</span>,
    },
    {
      key: 'created_at',
      header: 'Date de création',
      sortable: true,
      sortValue: (job) => new Date(job.created_at).getTime(),
      render: (job) => <span className="text-xs text-ink-600">{formatDate(job.created_at)}</span>,
    },
    {
      key: 'status',
      header: 'Statut',
      sortable: true,
      render: (job) => {
        const status = JOB_STATUS[job.status] || JOB_STATUS.ouverte
        return <Badge tone={status.tone}>{status.label}</Badge>
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      headerClassName: 'text-right',
      className: 'text-right',
      render: (job) => (
        <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
          <Dropdown
            trigger={
              <span className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700">
                <MoreHorizontal className="h-4 w-4" />
              </span>
            }
          >
            <DropdownItem icon={Eye} onClick={() => navigate(`/offres/${job.id}`)}>
              Consulter
            </DropdownItem>
            <DropdownItem icon={Pencil} onClick={() => navigate(`/offres/${job.id}/modifier`)}>
              Modifier
            </DropdownItem>
            <DropdownItem icon={Trash2} danger onClick={() => setPendingDelete(job)}>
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
        title="Offres d'emploi"
        description="Créez et suivez vos offres. Les critères sensibles sont automatiquement bloqués."
        actions={
          <Link to="/offres/nouvelle">
            <Button icon={Plus}>Nouvelle offre</Button>
          </Link>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={load}
        searchPlaceholder="Rechercher une offre ou une organisation…"
        searchKeys={['title', 'organization']}
        emptyIcon={BriefcaseBusiness}
        emptyTitle="Aucune offre d'emploi"
        emptyDescription="Créez une offre pour structurer l'analyse documentaire des candidatures."
        emptyAction={
          <Link to="/offres/nouvelle">
            <Button icon={Plus}>Créer une offre</Button>
          </Link>
        }
        filters={
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-9 min-w-[150px]"
            aria-label="Filtrer par statut"
          >
            <option value="">Tous les statuts</option>
            <option value="ouverte">Ouverte</option>
            <option value="en_pause">En pause</option>
            <option value="cloturee">Clôturée</option>
          </Select>
        }
        activeFilterCount={statusFilter ? 1 : 0}
        onClearFilters={() => setStatusFilter('')}
        onRowClick={(job) => navigate(`/offres/${job.id}`)}
        mobileRender={(job) => {
          const status = JOB_STATUS[job.status] || JOB_STATUS.ouverte
          return (
            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/offres/${job.id}`}
                    className="line-clamp-1 text-sm font-semibold text-ink-900"
                  >
                    {job.title}
                  </Link>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-500">
                    {job.organization}
                  </p>
                </div>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <div className="mt-3 flex items-center gap-4 text-[11px] text-ink-500">
                <span className="inline-flex items-center gap-1">
                  <UsersRound className="h-3 w-3" /> {job.candidate_count} candidature(s)
                </span>
                <span>{formatDate(job.created_at)}</span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Link to={`/offres/${job.id}`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full" icon={Eye}>
                    Consulter
                  </Button>
                </Link>
                <Link to={`/offres/${job.id}/modifier`} className="flex-1">
                  <Button variant="ghost" size="sm" className="w-full" icon={Pencil}>
                    Modifier
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => setPendingDelete(job)}
                  aria-label="Supprimer l'offre"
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
        title="Supprimer cette offre ?"
        description={
          pendingDelete
            ? `L'offre « ${pendingDelete.title} », ses candidatures et leurs documents seront supprimés définitivement.`
            : ''
        }
      />
    </div>
  )
}
