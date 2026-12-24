import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Eye,
  FileText,
  MessagesSquare,
  Pencil,
  ShieldCheck,
  Trash2,
  UsersRound,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'
import DataTable from '../components/ui/Table'
import Skeleton from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import { api } from '../services/api'
import {
  CANDIDATE_STATUS,
  JOB_STATUS,
  formatDate,
  formatDateTime,
} from '../utils/format'

function CriteriaList({ values, tone }) {
  if (!values?.length) {
    return <p className="text-xs text-ink-400">Aucun critère défini.</p>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((value) => (
        <Badge key={value} tone={tone}>
          {value}
        </Badge>
      ))}
    </div>
  )
}

export default function JobDetails() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [job, setJob] = useState(null)
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [jobData, candidateData] = await Promise.all([
        api.getJob(jobId),
        api.listJobCandidates(jobId),
      ])
      setJob(jobData)
      setCandidates(candidateData)
    } catch (err) {
      setError(err.message || "Impossible de charger l'offre d'emploi.")
    } finally {
      setLoading(false)
    }
  }, [jobId])

  useEffect(() => {
    load()
  }, [load])

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await api.deleteJob(jobId)
      toast.success("L'offre et ses données associées ont été supprimées.")
      navigate('/recruiter/jobs')
    } catch (err) {
      toast.error(err.message || "La suppression de l'offre a échoué.")
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: 'candidate_reference',
      header: 'Référence candidat',
      sortable: true,
      render: (candidate) => (
        <div className="min-w-0">
          <Link
            to={`/recruiter/applications/${candidate.id}`}
            onClick={(event) => event.stopPropagation()}
            className="font-mono text-xs font-semibold text-ink-900 hover:text-brand-700"
          >
            {candidate.candidate_reference}
          </Link>
          {candidate.display_name ? (
            <p className="mt-0.5 truncate text-[11px] text-ink-500">{candidate.display_name}</p>
          ) : null}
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
      key: 'processing_status',
      header: 'Statut de traitement',
      sortable: true,
      render: (candidate) => {
        const status = CANDIDATE_STATUS[candidate.processing_status] || CANDIDATE_STATUS.aucun_document
        return <Badge tone={status.tone}>{status.label}</Badge>
      },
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
      key: 'actions',
      header: 'Actions',
      sortable: false,
      headerClassName: 'text-right',
      className: 'text-right',
      render: (candidate) => (
        <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
          <Link to={`/recruiter/applications/${candidate.id}`}>
            <Button variant="ghost" size="sm" icon={Eye}>
              Consulter
            </Button>
          </Link>
        </div>
      ),
    },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Offres d'emploi"
          title="Offre introuvable"
          description="Cette offre n'existe pas ou n'est plus accessible."
          actions={
            <Link to="/recruiter/jobs">
              <Button variant="outline" icon={ArrowLeft}>
                Retour aux offres
              </Button>
            </Link>
          }
        />
        <Alert tone="danger" title="Chargement impossible">
          {error || "Cette offre d'emploi n'existe pas."}
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            Réessayer
          </Button>
        </Alert>
      </div>
    )
  }

  const status = JOB_STATUS[job.status] || JOB_STATUS.ouverte

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Détail de l'offre"
        title={job.title}
        description={`${job.organization} · création le ${formatDate(job.created_at)}`}
        actions={
          <>
            <Link to="/recruiter/jobs">
              <Button variant="outline" icon={ArrowLeft}>
                Retour
              </Button>
            </Link>
            <Link to={`/recruiter/assistant?job=${job.id}`}>
              <Button variant="outline" icon={MessagesSquare}>
                Assistant IA
              </Button>
            </Link>
            <Link to={`/recruiter/jobs/${job.id}/edit`}>
              <Button variant="outline" icon={Pencil}>
                Modifier
              </Button>
            </Link>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>
              Supprimer
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
            <BriefcaseBusiness className="h-3.5 w-3.5" /> Statut
          </p>
          <div className="mt-2">
            <Badge tone={status.tone} dot>
              {status.label}
            </Badge>
          </div>
          <p className="mt-2 text-[11px] text-ink-500">Mise à jour le {formatDateTime(job.updated_at)}</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
            <UsersRound className="h-3.5 w-3.5" /> Candidatures
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink-900">{job.candidate_count}</p>
          <p className="mt-1 text-[11px] text-ink-500">Identifiants internes, sans classement</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
            <FileText className="h-3.5 w-3.5" /> Documents
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink-900">{job.document_count}</p>
          <p className="mt-1 text-[11px] text-ink-500">CV importés pour cette offre</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
            <CalendarDays className="h-3.5 w-3.5" /> Création
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-900">{formatDate(job.created_at)}</p>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-500">
            <Building2 className="h-3 w-3" /> {job.organization}
          </p>
        </Card>
      </div>

      <Alert tone="neutral" icon={ShieldCheck} title="Assistance documentaire uniquement">
        Cette offre structure l'analyse de preuves. L'application ne classe, ne note, n'accepte et ne
        rejette aucun candidat. Validation humaine requise.
      </Alert>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Description du poste</CardTitle>
          </CardHeader>
          <CardContent>
            {job.description ? (
              <p className="whitespace-pre-line text-xs leading-relaxed text-ink-600">
                {job.description}
              </p>
            ) : (
              <p className="text-xs text-ink-400">Aucune description renseignée.</p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Critères obligatoires</CardTitle>
            </CardHeader>
            <CardContent>
              <CriteriaList values={job.required_criteria} tone="brand" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Critères préférentiels</CardTitle>
            </CardHeader>
            <CardContent>
              <CriteriaList values={job.preferred_criteria} tone="neutral" />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink-900">Candidatures associées</h3>
            <p className="text-[11px] text-ink-500">
              Références internes, documents importés et statut de traitement.
            </p>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={candidates}
          searchPlaceholder="Rechercher une référence candidat…"
          searchKeys={['candidate_reference', 'display_name']}
          emptyIcon={UsersRound}
          emptyTitle="Aucune candidature"
          emptyDescription="Les candidatures envoyées par les candidats avec un CV apparaîtront ici."
          onRowClick={(candidate) => navigate(`/recruiter/applications/${candidate.id}`)}
          mobileRender={(candidate) => {
            const candidateStatus =
              CANDIDATE_STATUS[candidate.processing_status] || CANDIDATE_STATUS.aucun_document
            return (
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/recruiter/applications/${candidate.id}`}
                      className="font-mono text-xs font-semibold text-ink-900"
                    >
                      {candidate.candidate_reference}
                    </Link>
                    {candidate.display_name ? (
                      <p className="mt-0.5 truncate text-[11px] text-ink-500">
                        {candidate.display_name}
                      </p>
                    ) : null}
                  </div>
                  <Badge tone={candidateStatus.tone}>{candidateStatus.label}</Badge>
                </div>
                <div className="mt-3 flex items-center gap-4 text-[11px] text-ink-500">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3 w-3" /> {candidate.document_count} document(s)
                  </span>
                  <span>{formatDate(candidate.created_at)}</span>
                </div>
                <Link to={`/recruiter/applications/${candidate.id}`} className="mt-3 block">
                  <Button variant="outline" size="sm" icon={Eye} className="w-full">
                    Consulter la candidature
                  </Button>
                </Link>
              </div>
            )
          }}
        />
      </div>

      <ConfirmationDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Supprimer cette offre ?"
        description={`L'offre « ${job.title} », ses ${job.candidate_count} candidature(s) et leurs documents seront supprimés définitivement.`}
      />

    </div>
  )
}
