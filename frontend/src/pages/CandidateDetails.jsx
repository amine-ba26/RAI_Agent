import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  CircleHelp,
  ClipboardCheck,
  Download,
  FileText,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import EvidenceMatrix from '../components/candidates/EvidenceMatrix'
import DocumentList from '../components/documents/DocumentList'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'
import EmptyState from '../components/ui/EmptyState'
import Skeleton from '../components/ui/Skeleton'
import Tabs from '../components/ui/Tabs'
import { useToast } from '../components/ui/Toast'
import { api, downloadDocument } from '../services/api'
import { CANDIDATE_STATUS, formatDate, formatDateTime } from '../utils/format'
import {
  HUMAN_VALIDATION_MESSAGE,
  HUMAN_VALIDATION_REQUIRED,
} from '../utils/constants'

export default function CandidateDetails() {
  const { candidateId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const autoAnalyzeRef = useRef(false)
  const toast = useToast()
  const [candidate, setCandidate] = useState(null)
  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [analysisError, setAnalysisError] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [activeTab, setActiveTab] = useState('matrix')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [documentToDelete, setDocumentToDelete] = useState(null)
  const [deletingDocument, setDeletingDocument] = useState(false)
  const [reprocessingId, setReprocessingId] = useState(null)
  const [downloadingDocumentId, setDownloadingDocumentId] = useState(null)

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true)
      setError(null)
      try {
        const candidateData = await api.getCandidate(candidateId)
        setCandidate(candidateData)
        try {
          const jobData = await api.getJob(candidateData.job_id)
          setJob(jobData)
        } catch {
          setJob(null)
        }
      } catch (err) {
        if (!silent) setError(err.message || 'Impossible de charger cette candidature.')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [candidateId],
  )

  useEffect(() => {
    load()
  }, [load])

  const analyze = useCallback(async () => {
    if (!candidate) return
    setAnalyzing(true)
    setAnalysisError(null)
    try {
      const result = await api.analyzeCandidate(candidate.id)
      setAnalysis(result)
      setActiveTab('matrix')
      toast.success('La matrice de preuves a été générée.')
    } catch (err) {
      setAnalysisError(err.message || "L'analyse documentaire a échoué.")
    } finally {
      setAnalyzing(false)
    }
  }, [candidate, toast])

  useEffect(() => {
    if (searchParams.get('analyse') !== '1' || autoAnalyzeRef.current || loading || !candidate) {
      return
    }
    const ready = (candidate.documents || []).some(
      (document) => document.processing_status === 'traite',
    )
    if (!ready) return
    autoAnalyzeRef.current = true
    analyze()
  }, [searchParams, loading, candidate, analyze])

  const confirmDeleteCandidate = async () => {
    setDeleting(true)
    try {
      await api.deleteCandidate(candidate.id)
      toast.success('La candidature et ses données associées ont été supprimées.')
      navigate('/recruiter/applications')
    } catch (err) {
      toast.error(err.message || 'La suppression de la candidature a échoué.')
    } finally {
      setDeleting(false)
    }
  }

  const confirmDeleteDocument = async () => {
    if (!documentToDelete) return
    setDeletingDocument(true)
    try {
      await api.deleteDocument(documentToDelete.id)
      setCandidate((current) =>
        current
          ? {
              ...current,
              documents: current.documents.filter((item) => item.id !== documentToDelete.id),
              document_count: Math.max(0, current.document_count - 1),
            }
          : current,
      )
      setDocumentToDelete(null)
      toast.success('Le document a été supprimé.')
      await load({ silent: true })
    } catch (err) {
      toast.error(err.message || 'La suppression du document a échoué.')
    } finally {
      setDeletingDocument(false)
    }
  }

  const reprocess = async (document) => {
    setReprocessingId(document.id)
    try {
      const updated = await api.reprocessDocument(document.id)
      setCandidate((current) =>
        current
          ? {
              ...current,
              documents: current.documents.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            }
          : current,
      )
      if (updated.processing_status === 'traite') {
        toast.success('Le document a été traité avec succès.')
      } else {
        toast.error(
          updated.processing_message || "Le traitement du document n'a pas pu aboutir.",
        )
      }
      await load({ silent: true })
    } catch (err) {
      toast.error(err.message || 'Le nouveau traitement du document a échoué.')
    } finally {
      setReprocessingId(null)
    }
  }

  const download = async (document) => {
    setDownloadingDocumentId(document.id)
    try {
      await downloadDocument(document.id, document.filename)
    } catch (err) {
      toast.error(err.message || 'Le téléchargement du document a échoué.')
    } finally {
      setDownloadingDocumentId(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-80" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  if (error || !candidate) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Candidatures"
          title="Candidature introuvable"
          description="Cette candidature n'existe pas ou n'est plus accessible."
          actions={
            <Link to="/recruiter/applications">
              <Button variant="outline" icon={ArrowLeft}>
                Retour
              </Button>
            </Link>
          }
        />
        <Alert tone="danger" title="Chargement impossible">
          {error || "Cette candidature n'existe pas."}
          <Button variant="outline" size="sm" className="mt-3" onClick={() => load()}>
            Réessayer
          </Button>
        </Alert>
      </div>
    )
  }

  const status = CANDIDATE_STATUS[candidate.processing_status] || CANDIDATE_STATUS.aucun_document
  const documents = candidate.documents || []
  const processedDocuments = documents.filter((document) => document.processing_status === 'traite')
  const canAnalyze = processedDocuments.length > 0 && !analyzing
  const hasAnalysis = Boolean(analysis)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dossier candidature"
        title={`Candidature ${candidate.candidate_reference}`}
        description={`${candidate.display_name ? `${candidate.display_name} · ` : ''}${
          candidate.job_title
        } · créée le ${formatDate(candidate.created_at)}`}
        actions={
          <>
            <Link to="/recruiter/applications">
              <Button variant="outline" icon={ArrowLeft}>
                Retour
              </Button>
            </Link>
            <Link to={`/recruiter/assistant?job=${candidate.job_id}&candidate=${candidate.id}`}>
              <Button variant="outline" icon={MessagesSquare}>
                Assistant IA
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
            <UserRound className="h-3.5 w-3.5" /> Référence interne
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-ink-900">
            {candidate.candidate_reference}
          </p>
          <p className="mt-1 text-[11px] text-ink-500">Aucun score ni classement associé</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
            <BriefcaseBusiness className="h-3.5 w-3.5" /> Offre associée
          </p>
          <Link
            to={`/recruiter/jobs/${candidate.job_id}`}
            className="mt-1 line-clamp-2 text-xs font-semibold text-ink-800 hover:text-brand-700"
          >
            {candidate.job_title}
          </Link>
          <p className="mt-1 truncate text-[11px] text-ink-500">{candidate.job_organization}</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
            <FileText className="h-3.5 w-3.5" /> Documents
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink-900">{documents.length}</p>
          <p className="mt-1 text-[11px] text-ink-500">
            {processedDocuments.length} prêt(s) pour l'analyse
          </p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
            <CalendarDays className="h-3.5 w-3.5" /> Statut
          </p>
          <div className="mt-2">
            <Badge tone={status.tone} dot>
              {status.label}
            </Badge>
          </div>
          <p className="mt-2 text-[11px] text-ink-500">
            Importée le {formatDateTime(candidate.created_at)}
          </p>
        </Card>
      </div>

      <Alert tone="warning" icon={ShieldCheck} title={HUMAN_VALIDATION_REQUIRED}>
        {HUMAN_VALIDATION_MESSAGE}
      </Alert>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card id="documents" className="scroll-mt-24">
            <CardHeader
              action={
                <Badge tone={documents.length ? 'brand' : 'neutral'}>
                  {documents.length} document(s)
                </Badge>
              }
            >
              <CardTitle>Documents du candidat</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-ink-800">Documents de la candidature</h4>
                <span className="inline-flex items-center gap-1 text-[10px] text-ink-400">
                  <Download className="h-3 w-3" /> Téléchargement disponible
                </span>
              </div>
              <DocumentList
                documents={documents}
                onDelete={setDocumentToDelete}
                onReprocess={reprocess}
                onDownload={download}
                busyDocumentId={reprocessingId}
                downloadingDocumentId={downloadingDocumentId}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              action={
                <div className="flex items-center gap-2">
                  {hasAnalysis ? (
                    <Badge tone="neutral">
                      {analysis.criteria_analysis?.length || 0} critère(s)
                    </Badge>
                  ) : null}
                  <Button
                    size="sm"
                    icon={Sparkles}
                    onClick={analyze}
                    loading={analyzing}
                    disabled={!canAnalyze}
                    title={
                      canAnalyze
                        ? "Générer la matrice de preuves"
                        : 'Importez un document prêt pour lancer l’analyse.'
                    }
                  >
                    {hasAnalysis ? "Relancer l'analyse" : "Lancer l'analyse"}
                  </Button>
                </div>
              }
            >
              <CardTitle>Analyse par preuves</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!processedDocuments.length && !analysis ? (
                <Alert tone="info" icon={FileText} title="Aucun document prêt">
                  Importez un CV au format PDF ou DOCX. L'analyse sera disponible dès que le document
                  aura été traité.
                </Alert>
              ) : null}

              {analysisError ? (
                <Alert tone="danger" title="Analyse impossible">
                  {analysisError}
                </Alert>
              ) : null}

              {analyzing ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-28 w-full" />
                  <p className="text-center text-[11px] text-ink-500">
                    Recherche des preuves documentaires et vérification des citations…
                  </p>
                </div>
              ) : hasAnalysis ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-ink-500">
                      Générée le {formatDateTime(analysis.generated_at)} ·{' '}
                      {analysis.job_title}
                    </p>
                    <Badge tone="brand" icon={ClipboardCheck}>
                      Validation humaine requise
                    </Badge>
                  </div>

                  <Tabs
                    active={activeTab}
                    onChange={setActiveTab}
                    tabs={[
                      {
                        key: 'matrix',
                        label: 'Matrice de preuves',
                        count: analysis.criteria_analysis?.length || 0,
                      },
                      {
                        key: 'missing',
                        label: 'Informations manquantes',
                        count:
                          (analysis.missing_information?.length || 0) +
                          (analysis.uncertain_information?.length || 0),
                      },
                      {
                        key: 'limits',
                        label: 'Limites',
                        count: analysis.limitations?.length || 0,
                      },
                    ]}
                  />

                  {activeTab === 'matrix' ? <EvidenceMatrix analysis={analysis} /> : null}

                  {activeTab === 'missing' ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-ink-200 bg-ink-50/60 p-4">
                        <p className="flex items-center gap-2 text-xs font-semibold text-ink-800">
                          <AlertTriangle className="h-3.5 w-3.5 text-ink-500" />
                          Aucune mention explicite ({analysis.missing_information?.length || 0})
                        </p>
                        {analysis.missing_information?.length ? (
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {analysis.missing_information.map((item) => (
                              <li key={item}>
                                <Badge tone="neutral">{item}</Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
                            Tous les critères disposent d'une mention explicite dans les documents.
                          </p>
                        )}
                        <p className="mt-3 text-[10px] leading-relaxed text-ink-500">
                          Une absence de mention ne signifie pas une absence de compétence. Seule une
                          vérification humaine permet de conclure.
                        </p>
                      </div>

                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                        <p className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                          <CircleHelp className="h-3.5 w-3.5" />
                          Mentions ambiguës ({analysis.uncertain_information?.length || 0})
                        </p>
                        {analysis.uncertain_information?.length ? (
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {analysis.uncertain_information.map((item) => (
                              <li key={item}>
                                <Badge tone="warning">{item}</Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-[11px] leading-relaxed text-amber-900">
                            Aucune mention ambiguë n'a été signalée par l'analyse.
                          </p>
                        )}
                        <p className="mt-3 text-[10px] leading-relaxed text-amber-800">
                          Un passage sémantiquement proche ne constitue pas une preuve explicite.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {activeTab === 'limits' ? (
                    <div className="space-y-3">
                      <ul className="space-y-2">
                        {(analysis.limitations || []).map((limitation, index) => (
                          <li
                            key={`${limitation}-${index}`}
                            className="flex gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-[11px] leading-relaxed text-ink-600"
                          >
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                            {limitation}
                          </li>
                        ))}
                      </ul>
                      <div className="rounded-xl border border-brand-100 bg-brand-50 px-3 py-2 text-[11px] leading-relaxed text-brand-800">
                        <p className="font-semibold">{HUMAN_VALIDATION_REQUIRED}</p>
                        <p className="mt-1">{HUMAN_VALIDATION_MESSAGE}</p>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardCheck}
                  title="Aucune analyse générée"
                  description="Lancez l'analyse pour organiser les preuves documentaires relatives aux critères de l'offre. Aucun score ne sera calculé."
                  action={
                    <Button
                      icon={Sparkles}
                      onClick={analyze}
                      loading={analyzing}
                      disabled={!canAnalyze}
                    >
                      Lancer l'analyse
                    </Button>
                  }
                  className="py-10"
                />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Critères de l'offre</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {job ? (
                <>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                      Critères obligatoires
                    </p>
                    {job.required_criteria?.length ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {job.required_criteria.map((criterion) => (
                          <Badge key={criterion} tone="brand">
                            {criterion}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-ink-400">Non renseignés.</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                      Critères préférentiels
                    </p>
                    {job.preferred_criteria?.length ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {job.preferred_criteria.map((criterion) => (
                          <Badge key={criterion} tone="neutral">
                            {criterion}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-ink-400">Non renseignés.</p>
                    )}
                  </div>
                  <Link
                    to={`/recruiter/jobs/${job.id}`}
                    className="text-[11px] font-medium text-brand-700 hover:text-brand-800"
                  >
                    Consulter l'offre
                  </Link>
                </>
              ) : (
                <p className="text-[11px] text-ink-400">
                  Les critères de l'offre n'ont pas pu être chargés.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assistant documentaire</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-[11px] leading-relaxed text-ink-500">
                Interrogez les documents de cette candidature. Chaque réponse s'appuie sur des
                passages précis et affiche ses sources.
              </p>
              <Link
                to={`/recruiter/assistant?job=${candidate.job_id}&candidate=${candidate.id}`}
                className="block"
              >
                <Button variant="outline" icon={MessagesSquare} className="w-full">
                  Ouvrir l'assistant
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Confidentialité</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] leading-relaxed text-ink-500">
              <p>
                Les fichiers sont conservés localement et ne sont pas envoyés à un service d'IA
                externe.
              </p>
              <p>
                Les coordonnées visibles sont masquées automatiquement. Cette protection ne garantit
                pas une anonymisation complète : vérifiez toujours les documents originaux.
              </p>
              <p>
                La suppression d'un document retire le fichier associé. La suppression de la
                candidature retire l'ensemble de ses données.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmationDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDeleteCandidate}
        loading={deleting}
        title="Supprimer cette candidature ?"
        description={`La candidature ${candidate.candidate_reference} et ses ${documents.length} document(s) seront supprimés définitivement.`}
      />

      <ConfirmationDialog
        open={Boolean(documentToDelete)}
        onClose={() => setDocumentToDelete(null)}
        onConfirm={confirmDeleteDocument}
        loading={deletingDocument}
        title="Supprimer ce document ?"
        description={
          documentToDelete
            ? `Le fichier « ${documentToDelete.filename} » sera supprimé définitivement.`
            : ''
        }
      />
    </div>
  )
}
