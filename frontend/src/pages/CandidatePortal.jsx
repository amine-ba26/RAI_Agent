import { useCallback, useEffect, useRef, useState } from 'react'
import { BriefcaseBusiness, CheckCircle2, FileUp, LogOut, RefreshCw, Send } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import Input from '../components/ui/Input'
import { useToast } from '../components/ui/Toast'
import { api, uploadDocument } from '../services/api'
import { formatDate } from '../utils/format'

const APPLICATION_STATUS = {
  pending: { label: 'En cours d’examen', tone: 'warning' },
  accepted: { label: 'Acceptée', tone: 'success' },
  rejected: { label: 'Non retenue', tone: 'neutral' },
}

export default function CandidatePortal() {
  const { user, signOut } = useAuth()
  const toast = useToast()
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedJob, setSelectedJob] = useState(null)
  const [file, setFile] = useState(null)
  const [displayName, setDisplayName] = useState(user?.user_metadata?.display_name || '')
  const [submitting, setSubmitting] = useState(false)
  const fileInput = useRef(null)
  const knownStatuses = useRef(null)
  const logout = async () => {
    const { error: signOutError } = await signOut()
    if (signOutError) toast.error('La déconnexion a échoué. Réessayez.')
  }

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    setError('')
    try {
      const [jobData, applicationData] = await Promise.all([
        api.listCandidateJobs(),
        api.listMyApplications(),
      ])
      setJobs(jobData)
      if (knownStatuses.current) {
        for (const application of applicationData) {
          const previousStatus = knownStatuses.current.get(application.id)
          if (previousStatus && previousStatus !== application.application_status) {
            const status = APPLICATION_STATUS[application.application_status]
            if (status) {
              toast.info(`Le statut de votre candidature pour « ${application.job_title} » a changé : ${status.label}.`)
            }
          }
        }
      }
      knownStatuses.current = new Map(
        applicationData.map((application) => [application.id, application.application_status]),
      )
      setApplications(applicationData)
    } catch (loadError) {
      setError(loadError.message || 'Impossible de charger votre espace candidat.')
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
    const timer = window.setInterval(() => load(true), 30000)
    return () => window.clearInterval(timer)
  }, [load])

  const appliedJobIds = new Set(applications.map((application) => application.job_id))

  const apply = async (event) => {
    event.preventDefault()
    if (!selectedJob || !file) return
    setSubmitting(true)
    try {
      const targetApplication = selectedJob.candidate_id
        ? { id: selectedJob.candidate_id }
        : await api.createCandidate(selectedJob.id, {
            display_name: displayName.trim() || null,
          })
      try {
        const document = await uploadDocument(targetApplication.id, file)
        if (document?.processing_status !== 'traite') {
          await load()
          toast.error('Votre CV a été reçu, mais n’a pas pu être traité. Envoyez une nouvelle version ou réessayez plus tard.')
          setSelectedJob(null)
          return
        }
      } catch (uploadError) {
        await load()
        toast.error(`Votre candidature est enregistrée, mais l’envoi du CV a échoué : ${uploadError.message}`)
        setSelectedJob(null)
        return
      }
      toast.success('Votre candidature et votre CV ont bien été envoyés.')
      setSelectedJob(null)
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      await load()
    } catch (applyError) {
      toast.error(applyError.message || 'L’envoi de votre candidature a échoué.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-ink-50">
      <header className="sticky top-0 z-20 border-b border-ink-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <BriefcaseBusiness className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">Espace candidat</p>
              <p className="max-w-[200px] truncate text-xs text-ink-500">{user?.email}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" icon={LogOut} onClick={logout}>
            Déconnexion
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Bienvenue</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink-950">
                Offres et candidatures
              </h1>
              <p className="mt-1 text-sm text-ink-500">
                Consultez les postes ouverts et suivez les réponses des recruteurs.
              </p>
            </div>
            <Button variant="outline" icon={RefreshCw} onClick={load} loading={loading}>
              Actualiser
            </Button>
          </div>
        </section>

        {error ? <Alert tone="danger" title="Espace indisponible">{error}</Alert> : null}

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-ink-900">Mes candidatures</h2>
          {applications.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {applications.map((application) => {
                const status = APPLICATION_STATUS[application.application_status] || APPLICATION_STATUS.pending
                return (
                  <Card key={application.id}>
                    <CardContent className="flex items-start justify-between gap-4 p-5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-900">
                          {application.job_title}
                        </p>
                        <p className="mt-1 truncate text-xs text-ink-500">
                          {application.job_organization}
                        </p>
                        <p className="mt-3 text-xs text-ink-400">
                          Envoyée le {formatDate(application.created_at)}
                        </p>
                        {application.processing_status !== 'traite' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={FileUp}
                            className="mt-3"
                            onClick={() => {
                              setSelectedJob({
                                id: application.job_id,
                                title: application.job_title,
                                organization: application.job_organization,
                                candidate_id: application.id,
                              })
                              setFile(null)
                              if (fileInput.current) fileInput.current.value = ''
                            }}
                          >
                            Ajouter un CV
                          </Button>
                        ) : null}
                      </div>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-sm text-ink-500">
                {loading ? 'Chargement de vos candidatures…' : 'Vous n’avez pas encore envoyé de candidature.'}
              </CardContent>
            </Card>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-ink-900">Offres ouvertes</h2>
          {jobs.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {jobs.map((job) => (
                <Card key={job.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle>{job.title}</CardTitle>
                        <p className="mt-1 text-xs text-ink-500">{job.organization}</p>
                      </div>
                      {appliedJobIds.has(job.id) ? (
                        <Badge tone="success">Candidature envoyée</Badge>
                      ) : null}
                    </div>
                  </CardHeader>
                  <CardContent>
                    {job.description ? (
                      <p className="whitespace-pre-line text-sm leading-relaxed text-ink-600">
                        {job.description}
                      </p>
                    ) : null}
                    {job.required_criteria?.length ? (
                      <p className="mt-3 text-xs text-ink-500">
                        Compétences recherchées : {job.required_criteria.join(', ')}
                      </p>
                    ) : null}
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="text-xs text-ink-400">Publiée le {formatDate(job.created_at)}</span>
                      <Button
                        size="sm"
                        icon={Send}
                        disabled={appliedJobIds.has(job.id)}
                        onClick={() => {
                          setSelectedJob(job)
                          setDisplayName(user?.user_metadata?.display_name || '')
                          setFile(null)
                          if (fileInput.current) fileInput.current.value = ''
                        }}
                      >
                        Postuler
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-sm text-ink-500">
                {loading ? 'Chargement des offres…' : 'Aucune offre ouverte pour le moment.'}
              </CardContent>
            </Card>
          )}
        </section>
      </div>

      {selectedJob ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="application-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="application-title" className="text-lg font-semibold text-ink-900">
              Postuler — {selectedJob.title}
            </h2>
            <p className="mt-1 text-sm text-ink-500">{selectedJob.organization}</p>
            <form onSubmit={apply} className="mt-5 space-y-4">
              <Input
                label="Nom affiché au recruteur"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={255}
                required
              />
              <label className="block text-xs font-medium text-ink-700">
                CV (PDF ou DOCX) *
                <span className="mt-1.5 flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-ink-300 px-3 text-sm text-ink-600 hover:border-brand-400">
                  <FileUp className="h-4 w-4 text-brand-600" />
                  {file?.name || 'Choisir un fichier'}
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    required
                    className="sr-only"
                    onChange={(event) => setFile(event.target.files?.[0] || null)}
                  />
                </span>
              </label>
              <Alert tone="neutral" icon={CheckCircle2}>
                Votre CV sera transmis au recruteur. Des extraits peuvent être utilisés par son
                assistant IA pour rechercher des informations; toute décision appartient à un humain.
              </Alert>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedJob(null)
                    setFile(null)
                    if (fileInput.current) fileInput.current.value = ''
                  }}
                  disabled={submitting}
                >
                  Annuler
                </Button>
                <Button type="submit" icon={Send} loading={submitting} disabled={!file}>
                  Envoyer ma candidature
                </Button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </main>
  )
}
