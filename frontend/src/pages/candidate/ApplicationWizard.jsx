import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, CheckCircle2, FileUp, Send } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, uploadDocument } from '../../services/api'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Textarea from '../../components/ui/Textarea'
import Alert from '../../components/ui/Alert'
import { Card, CardContent } from '../../components/ui/Card'

const steps = ['CV', 'Informations', 'Expérience', 'Compléments', 'Validation']

export default function ApplicationWizard() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState(null)
  const [application, setApplication] = useState(null)
  const [profile, setProfile] = useState({})
  const [step, setStep] = useState(0)
  const [file, setFile] = useState(null)
  const [answers, setAnswers] = useState({})
  const [experience, setExperience] = useState('')
  const [education, setEducation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    Promise.all([api.getJob(jobId).catch(() => api.listCandidateJobs().then((jobs) => jobs.find((item) => item.id === jobId))), api.getCandidateProfile()])
      .then(async ([jobData, profileData]) => {
        setJob(jobData); setProfile(profileData)
      })
  }, [jobId])

  const createDraft = async () => {
    if (!application) {
      const created = await api.createCandidate(jobId, { display_name: profile.full_name || null, application_answers: answers })
      setApplication(created)
      return created
    }
    return application
  }

  const upload = async () => {
    const draft = await createDraft()
    if (!draft) throw new Error('Impossible de créer le brouillon.')
    await uploadDocument(draft.id, file)
  }

  const submit = async () => {
    setSubmitting(true); setError('')
    try {
      let draft = await createDraft()
      await api.submitApplication(draft.id, {
        display_name: `${profile.full_name || ''}`.trim() || null,
        application_answers: {
          ...answers,
          experience,
          education,
          skills: profile.skills || [],
        },
      })
      setStep(5)
    } catch (submitError) {
      setError(submitError.message || 'Impossible d’envoyer la candidature.')
    } finally { setSubmitting(false) }
  }

  if (!job) return <div className="h-40 animate-pulse rounded-xl bg-ink-100" />
  if (step === 5) return (
    <Card><CardContent className="py-16 text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
      <h1 className="mt-4 text-2xl font-semibold text-ink-950">Candidature envoyée</h1>
      <p className="mt-2 text-sm text-ink-500">Votre candidature pour {job.title} est bien enregistrée.</p>
      <Button className="mt-6" onClick={() => navigate('/candidate/applications')}>Voir mes candidatures</Button>
    </CardContent></Card>
  )

  return (
    <div className="mx-auto max-w-3xl">
      <button type="button" onClick={() => navigate('/candidate/offers')} className="mb-4 flex items-center gap-2 text-sm text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Retour aux offres</button>
      <Card>
        <CardContent className="p-5 sm:p-7">
          <div className="border-b border-ink-100 pb-5">
            <p className="text-xs font-semibold text-brand-700">{job.organization}</p>
            <h1 className="mt-1 text-xl font-semibold text-ink-950">{job.title}</h1>
          </div>
          <div className="my-6 grid grid-cols-5 gap-2">
            {steps.map((label, index) => (
              <div key={label} className={index <= step ? 'text-brand-700' : 'text-ink-400'}>
                <div className={`h-1.5 rounded-full ${index <= step ? 'bg-brand-600' : 'bg-ink-200'}`} />
                <p className="mt-2 hidden text-[10px] sm:block">{label}</p>
              </div>
            ))}
          </div>
          {error ? <Alert tone="danger" className="mb-5">{error}</Alert> : null}
          {step === 0 ? (
            <div>
              <h2 className="text-lg font-semibold">Téléchargez votre CV</h2>
              <label className="mt-4 flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink-300 text-center hover:border-brand-400">
                <FileUp className="h-7 w-7 text-brand-600" /><span className="mt-3 text-sm font-medium">{file?.name || 'Choisir un fichier PDF ou DOCX'}</span>
                <input ref={inputRef} type="file" accept=".pdf,.docx" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] || null)} />
              </label>
            </div>
          ) : null}
          {step === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Nom complet" value={profile.full_name || ''} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })} />
              <Input label="E-mail" value={profile.email || ''} onChange={(event) => setProfile({ ...profile, email: event.target.value })} />
              <Input label="Téléphone" value={profile.phone || ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
              <Input label="Localisation" value={profile.location || ''} onChange={(event) => setProfile({ ...profile, location: event.target.value })} />
              <Input label="LinkedIn" value={profile.linkedin_url || ''} onChange={(event) => setProfile({ ...profile, linkedin_url: event.target.value })} className="sm:col-span-2" />
            </div>
          ) : null}
          {step === 2 ? (
            <div className="space-y-4"><Textarea label="Expérience professionnelle" value={experience} onChange={(event) => setExperience(event.target.value)} /><Textarea label="Formation" value={education} onChange={(event) => setEducation(event.target.value)} /></div>
          ) : null}
          {step === 3 ? (
            <div className="space-y-4">
              <Textarea label="Lettre de motivation" value={answers.cover_letter || ''} onChange={(event) => setAnswers({ ...answers, cover_letter: event.target.value })} />
              {(job.application_questions || []).map((question) => (
                <Input key={question.id || question.label} label={question.label} value={answers[question.id || question.label] || ''} onChange={(event) => setAnswers({ ...answers, [question.id || question.label]: event.target.value })} required={question.is_required} />
              ))}
            </div>
          ) : null}
          {step === 4 ? (
            <div className="space-y-4">
              <Alert tone="neutral">Vérifiez vos informations avant l’envoi. Votre CV sera associé à cette candidature.</Alert>
              <div className="grid gap-3 rounded-xl border border-ink-200 p-4 text-sm sm:grid-cols-2"><p><strong>Nom</strong><br />{profile.full_name || 'Non renseigné'}</p><p><strong>CV</strong><br />{file?.name || 'Non fourni'}</p><p><strong>Expérience</strong><br />{experience || 'Non renseignée'}</p><p><strong>Formation</strong><br />{education || 'Non renseignée'}</p></div>
            </div>
          ) : null}
          <div className="mt-7 flex justify-between">
            <Button variant="outline" disabled={step === 0} onClick={() => setStep((value) => value - 1)}>Retour</Button>
            {step < 4 ? <Button disabled={step === 0 && !file} onClick={() => step === 0 ? upload().then(() => setStep(1)).catch((uploadError) => setError(uploadError.message)) : setStep((value) => value + 1)}>Continuer</Button> : <Button icon={Send} loading={submitting} onClick={submit}>Envoyer la candidature</Button>}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
