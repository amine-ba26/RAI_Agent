import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Bot,
  FileText,
  MessagesSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import ChatMessage from '../components/assistant/ChatMessage'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import Select from '../components/ui/Select'
import Skeleton from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import { api } from '../services/api'
import { CANDIDATE_STATUS, relativeDate } from '../utils/format'

const INTRO_CONTENT =
  "Posez une question sur les documents du candidat sélectionné. Je recherche les passages utiles et je réponds uniquement à partir des preuves retrouvées, avec leurs sources. Je ne classe, ne note et ne recommande aucun candidat. La validation humaine est requise."

function introMessage() {
  return {
    id: `intro-${Date.now()}`,
    role: 'assistant',
    kind: 'intro',
    content: INTRO_CONTENT,
  }
}

function messageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export default function Assistant() {
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const requestedJob = searchParams.get('job') || ''
  const requestedCandidate = searchParams.get('candidate') || ''

  const [jobs, setJobs] = useState([])
  const [candidates, setCandidates] = useState([])
  const [jobId, setJobId] = useState('')
  const [candidateId, setCandidateId] = useState('')
  const [loadingJobs, setLoadingJobs] = useState(true)
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [contextError, setContextError] = useState(null)
  const [messages, setMessages] = useState([introMessage()])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [conversations, setConversations] = useState([])
  const [historySince, setHistorySince] = useState(null)
  const endRef = useRef(null)

  useEffect(() => {
    let active = true
    const loadJobs = async () => {
      setLoadingJobs(true)
      setContextError(null)
      try {
        const data = await api.listJobs()
        if (!active) return
        setJobs(data)
        setJobId((current) => {
          if (current && data.some((job) => job.id === current)) return current
          if (requestedJob && data.some((job) => job.id === requestedJob)) return requestedJob
          return data[0]?.id || ''
        })
      } catch (err) {
        if (active) setContextError(err.message || 'Impossible de charger les offres.')
      } finally {
        if (active) setLoadingJobs(false)
      }
    }
    loadJobs()
    return () => {
      active = false
    }
  }, [requestedJob])

  useEffect(() => {
    if (!jobId) {
      setCandidates([])
      setCandidateId('')
      return undefined
    }
    let active = true
    const loadCandidates = async () => {
      setLoadingCandidates(true)
      setContextError(null)
      try {
        const data = await api.listJobCandidates(jobId)
        if (!active) return
        setCandidates(data)
        setCandidateId((current) => {
          if (current && data.some((candidate) => candidate.id === current)) return current
          if (requestedCandidate && data.some((candidate) => candidate.id === requestedCandidate)) {
            return requestedCandidate
          }
          return data[0]?.id || ''
        })
      } catch (err) {
        if (active) setContextError(err.message || 'Impossible de charger les candidatures.')
      } finally {
        if (active) setLoadingCandidates(false)
      }
    }
    loadCandidates()
    return () => {
      active = false
    }
  }, [jobId, requestedCandidate])

  useEffect(() => {
    setMessages([introMessage()])
    setInput('')
    setHistorySince(null)
  }, [jobId, candidateId])

  const loadConversations = useCallback(async (id) => {
    if (!id) {
      setConversations([])
      return
    }
    try {
      setConversations(await api.listConversations(id))
    } catch {
      setConversations([])
    }
  }, [])

  useEffect(() => {
    loadConversations(candidateId)
  }, [candidateId, loadConversations])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  const selectedJob = useMemo(() => jobs.find((job) => job.id === jobId) || null, [jobs, jobId])
  const selectedCandidate = useMemo(
    () => candidates.find((candidate) => candidate.id === candidateId) || null,
    [candidates, candidateId],
  )
  const suggestedQuestions = useMemo(() => {
    if (!selectedJob || !selectedCandidate) return []

    const questions = []
    const answers = selectedCandidate.application_answers || {}
    const answeredQuestionIds = (selectedJob.application_questions || [])
      .filter((question) => {
        const answer = answers[question.id || question.label]
        return typeof answer === 'string' && answer.trim().length > 0
      })
      .map((question) => {
        const label = String(question.label || '').trim().slice(0, 100)
        return label
          ? `Que révèlent les documents sur le sujet « ${label} » abordé dans la candidature ?`
          : null
      })
      .filter(Boolean)

    questions.push(...answeredQuestionIds)
    for (const criterion of [
      ...(selectedJob.required_criteria || []),
      ...(selectedJob.preferred_criteria || []),
    ]) {
      questions.push(
        `Quels passages du CV documentent « ${criterion} » pour le poste de ${selectedJob.title} ?`,
      )
    }
    questions.push(
      `Quelles expériences du CV se rapportent aux missions du poste de ${selectedJob.title} ?`,
      `Quelles informations professionnelles pertinentes pour ${selectedJob.title} ne sont pas mentionnées dans le CV ?`,
    )
    return [...new Set(questions)].slice(0, 5)
  }, [selectedCandidate, selectedJob])

  const candidateStatus = selectedCandidate
    ? CANDIDATE_STATUS[selectedCandidate.processing_status] || CANDIDATE_STATUS.aucun_document
    : null
  const hasReadyDocuments = selectedCandidate
    ? ['traite', 'partiel'].includes(selectedCandidate.processing_status)
    : false
  const canAsk = Boolean(jobId && candidateId && hasReadyDocuments && !sending)

  const send = async (rawQuestion) => {
    const question = (rawQuestion ?? input).trim()
    if (!question || sending) return
    if (question.length < 3) {
      toast.error('Votre question doit contenir au moins 3 caractères.')
      return
    }
    if (!jobId || !candidateId) {
      toast.error('Sélectionnez une offre et une candidature.')
      return
    }
    if (!hasReadyDocuments) {
      toast.error("Aucun document prêt n'est disponible pour cette candidature.")
      return
    }

    setInput('')
    setMessages((current) => [
      ...current,
      { id: messageId('user'), role: 'user', content: question },
    ])
    setSending(true)
    try {
      const response = await api.chat({
        job_id: jobId,
        candidate_id: candidateId,
        question,
        ...(historySince ? { history_since: historySince } : {}),
      })
      setMessages((current) => [
        ...current,
        { id: messageId('assistant'), role: 'assistant', response },
      ])
      await loadConversations(candidateId)
    } catch (err) {
      const message = err.message || "L'assistant n'a pas pu répondre."
      setMessages((current) => [
        ...current,
        {
          id: messageId('error'),
          role: 'assistant',
          kind: 'error',
          content: message,
        },
      ])
      toast.error(message)
    } finally {
      setSending(false)
    }
  }

  const resetConversation = () => {
    setMessages([introMessage()])
    setInput('')
    setHistorySince(new Date().toISOString())
  }

  const refresh = async () => {
    if (jobId) {
      try {
        setCandidates(await api.listJobCandidates(jobId))
      } catch {
        toast.error('Impossible de rafraîchir les candidatures.')
      }
    }
    loadConversations(candidateId)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assistant documentaire"
        title="Assistant IA"
        description="Posez une question sur un CV. L'assistant recherche les passages pertinents et répond uniquement à partir des documents disponibles."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={refresh}>
              Actualiser
            </Button>
            <Button icon={Plus} onClick={resetConversation}>
              Nouvelle conversation
            </Button>
          </>
        }
      />

      <Alert tone="neutral" icon={ShieldCheck} title="Assistance, pas décision">
        L'assistant ne prend aucune décision de recrutement. Il organise des preuves documentaires.
        Les documents importés sont traités comme du contenu non fiable. Validation humaine requise.
      </Alert>

      {contextError ? (
        <Alert tone="danger" title="Contexte indisponible">
          {contextError}
        </Alert>
      ) : null}

      {loadingJobs ? (
        <div className="grid gap-6 lg:grid-cols-[320px,minmax(0,1fr)]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-[520px] w-full" />
        </div>
      ) : !jobs.length ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-ink-200 bg-ink-50 text-ink-400">
              <MessagesSquare className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-ink-800">Aucune offre disponible</h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-500">
              Créez une offre, ajoutez une candidature, puis importez un CV pour interroger
              l'assistant.
            </p>
            <Link to="/recruiter/jobs/new" className="mt-4 inline-block">
              <Button icon={Plus}>Créer une offre</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[320px,minmax(0,1fr)]">
          <div className="space-y-4 lg:sticky lg:top-20">
            <Card>
              <CardHeader>
                <CardTitle>Contexte</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select
                  label="Offre d'emploi"
                  value={jobId}
                  onChange={(event) => setJobId(event.target.value)}
                >
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} — {job.organization}
                    </option>
                  ))}
                </Select>

                {loadingCandidates ? (
                  <Skeleton className="h-10 w-full" />
                ) : candidates.length ? (
                  <Select
                    label="Candidature"
                    value={candidateId}
                    onChange={(event) => setCandidateId(event.target.value)}
                  >
                    {candidates.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.display_name || candidate.candidate_reference}
                        {candidate.display_name ? ` — ${candidate.candidate_reference}` : ''}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Alert tone="warning" icon={FileText} title="Aucune candidature">
                    Cette offre ne contient aucune candidature.
                    <div className="mt-2">
                      <Link to={`/recruiter/jobs/${jobId}`} className="font-semibold underline">
                        Gérer les candidatures
                      </Link>
                    </div>
                  </Alert>
                )}

                {selectedCandidate ? (
                  <div className="space-y-2 rounded-xl border border-ink-200 bg-ink-50/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                        Documents
                      </span>
                      {candidateStatus ? (
                        <Badge tone={candidateStatus.tone}>{candidateStatus.label}</Badge>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-ink-600">
                      {selectedCandidate.document_count} document(s) · {selectedJob?.title}
                    </p>
                    {!hasReadyDocuments ? (
                      <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-amber-700">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        Importez un document prêt pour interroger l'assistant.
                      </p>
                    ) : null}
                    <Link
                      to={`/recruiter/applications/${selectedCandidate.id}`}
                      className="inline-block text-[10px] font-medium text-brand-700 hover:text-brand-800"
                    >
                      Ouvrir le dossier
                    </Link>
                  </div>
                ) : null}

                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                    <Sparkles className="h-3 w-3" /> Suggestions
                  </p>
                  <div className="space-y-1.5">
                    {suggestedQuestions.length ? suggestedQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => send(question)}
                        disabled={!canAsk}
                        className="focus-ring w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-left text-[11px] leading-relaxed text-ink-600 transition-colors hover:border-brand-200 hover:bg-brand-50/60 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {question}
                      </button>
                    )) : (
                      <p className="rounded-lg border border-dashed border-ink-200 px-2.5 py-2 text-[11px] leading-relaxed text-ink-400">
                        Sélectionnez une offre et une candidature pour obtenir des questions adaptées à leur contexte.
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {conversations.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>Questions récentes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {conversations.slice(0, 5).map((conversation) => (
                    <div
                      key={conversation.id}
                      className="rounded-lg border border-ink-100 bg-ink-50/50 px-2.5 py-2"
                    >
                      <p className="line-clamp-2 text-[11px] font-medium text-ink-700">
                        {conversation.question}
                      </p>
                      <p className="mt-1 text-[10px] text-ink-400">
                        {relativeDate(conversation.created_at)}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </div>

          <Card className="flex h-[72vh] min-h-[520px] flex-col overflow-hidden lg:h-[calc(100vh-190px)] lg:min-h-[600px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink-800">
                    {selectedCandidate
                      ? selectedCandidate.display_name || selectedCandidate.candidate_reference
                      : 'Assistant documentaire'}
                  </p>
                  <p className="truncate text-[10px] text-ink-400">
                    {selectedJob ? selectedJob.title : 'Sélectionnez un contexte documentaire'}
                  </p>
                </div>
              </div>
              <Badge tone="brand">Validation humaine</Badge>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto bg-ink-50/40 px-4 py-4">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {sending ? (
                <div className="flex items-center gap-2.5 text-[11px] text-ink-500">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border border-brand-100 bg-white text-brand-600">
                    <Bot className="h-4 w-4" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-white px-3 py-1.5">
                    Recherche dans les documents…
                  </span>
                </div>
              ) : null}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault()
                send()
              }}
              className="border-t border-ink-100 bg-white px-3 py-3"
            >
              {!hasReadyDocuments && selectedCandidate ? (
                <p className="mb-2 flex items-center gap-1.5 text-[10px] text-amber-700">
                  <AlertTriangle className="h-3 w-3" />
                  Aucun document prêt : importez un CV pour permettre à l'assistant de répondre.
                </p>
              ) : null}
              <div className="flex items-end gap-2">
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      send()
                    }
                  }}
                  rows={2}
                  minLength={3}
                  maxLength={2000}
                  placeholder="Ex. Quelles compétences Python sont mentionnées dans ce CV ?"
                  disabled={!selectedCandidate || sending}
                  className="focus-ring max-h-32 min-h-[44px] flex-1 resize-y rounded-xl border border-ink-300 bg-white px-3 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-500 disabled:bg-ink-50"
                />
                <Button
                  type="submit"
                  icon={Send}
                  loading={sending}
                  disabled={!canAsk || input.trim().length < 3}
                  className="h-11"
                >
                  Envoyer
                </Button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-ink-400">
                Les réponses s'appuient uniquement sur les documents sélectionnés. Les citations sont
                vérifiées avant affichage.
              </p>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}
