import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Save, ShieldCheck, Sparkles, Wand2 } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import CriteriaInput from '../components/jobs/CriteriaInput'
import Alert from '../components/ui/Alert'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Skeleton from '../components/ui/Skeleton'
import Textarea from '../components/ui/Textarea'
import { useToast } from '../components/ui/Toast'
import { api } from '../services/api'

const EMPTY_FORM = {
  title: '',
  organization: '',
  description: '',
  responsibilities: '',
  location: '',
  workplace_type: 'on_site',
  employment_type: 'full_time',
  experience_level: '',
  salary_min: '',
  salary_max: '',
  required_criteria: [],
  preferred_criteria: [],
  status: 'ouverte',
}

export default function CreateJob() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const isEdit = Boolean(jobId)

  const [form, setForm] = useState(EMPTY_FORM)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [error, setError] = useState(null)
  const [violations, setViolations] = useState([])
  const [suggestions, setSuggestions] = useState(null)

  useEffect(() => {
    if (!isEdit) return
    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const job = await api.getJob(jobId)
        if (!active) return
        setForm({
          title: job.title,
          organization: job.organization,
          description: job.description,
          responsibilities: job.responsibilities || '',
          location: job.location || '',
          workplace_type: job.workplace_type || 'on_site',
          employment_type: job.employment_type || 'full_time',
          experience_level: job.experience_level || '',
          salary_min: job.salary_min ?? '',
          salary_max: job.salary_max ?? '',
          required_criteria: job.required_criteria,
          preferred_criteria: job.preferred_criteria,
          status: job.status,
        })
      } catch (err) {
        if (active) setError(err.message || "Impossible de charger l'offre.")
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [isEdit, jobId])

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    setViolations([])

    if (form.title.trim().length < 2) {
      setError('Le titre du poste doit contenir au moins 2 caractères.')
      return
    }
    if (form.organization.trim().length < 2) {
      setError("L'organisation doit contenir au moins 2 caractères.")
      return
    }
    if (
      form.salary_min !== '' &&
      form.salary_max !== '' &&
      Number(form.salary_max) < Number(form.salary_min)
    ) {
      setError('Le salaire maximum doit être supérieur ou égal au salaire minimum.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        title: form.title.trim(),
        organization: form.organization.trim(),
        description: form.description.trim(),
        responsibilities: form.responsibilities.trim(),
        location: form.location.trim(),
        workplace_type: form.workplace_type,
        employment_type: form.employment_type,
        experience_level: form.experience_level,
        salary_min: form.salary_min === '' ? null : Number(form.salary_min),
        salary_max: form.salary_max === '' ? null : Number(form.salary_max),
        required_criteria: form.required_criteria,
        preferred_criteria: form.preferred_criteria,
        status: form.status,
      }
      const saved = isEdit ? await api.updateJob(jobId, payload) : await api.createJob(payload)
      toast.success(isEdit ? "L'offre a été mise à jour." : "L'offre a été publiée.")
      navigate(`/recruiter/jobs/${saved.id}`)
    } catch (err) {
      setError(err.message || "L'enregistrement de l'offre a échoué.")
      setViolations(err.violations || [])
    } finally {
      setSaving(false)
    }
  }

  const suggest = async () => {
    setError(null)
    if (form.title.trim().length < 2) {
      setError("Renseignez d'abord l'intitulé du poste pour obtenir des suggestions.")
      return
    }
    setSuggesting(true)
    try {
      const data = await api.suggestCriteria({
        title: form.title.trim(),
        organization: form.organization.trim(),
        description: form.description.trim(),
      })
      setSuggestions(data)
      if (!data.required_criteria.length && !data.preferred_criteria.length) {
        toast.info("Aucun critère exploitable n'a été proposé.")
      }
    } catch (err) {
      setError(err.message || 'La suggestion de critères a échoué.')
    } finally {
      setSuggesting(false)
    }
  }

  const addSuggestion = (type, value) => {
    setForm((current) => {
      const list = current[type]
      if (list.some((item) => item.toLowerCase() === value.toLowerCase())) return current
      return { ...current, [type]: [...list, value] }
    })
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isEdit ? 'Modification' : 'Création'}
        title={isEdit ? "Modifier l'offre d'emploi" : "Créer une offre d'emploi"}
        description="Définissez un poste et des critères strictement professionnels. Les critères liés à des caractéristiques protégées sont automatiquement refusés."
        actions={
          <Link to="/recruiter/jobs">
            <Button variant="outline" icon={ArrowLeft}>
              Retour
            </Button>
          </Link>
        }
      />

      {error ? (
        <Alert tone="danger" title="Action impossible">
          <p>{error}</p>
          {violations.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-4">
              {violations.map((violation, index) => (
                <li key={`${violation.terme}-${index}`}>
                  <strong>{violation.terme}</strong> — {violation.categorie} : {violation.raison}
                </li>
              ))}
            </ul>
          ) : null}
        </Alert>
      ) : null}

      <form onSubmit={submit} className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Informations du poste</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Intitulé du poste *"
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                placeholder="Développeur Full Stack Python / React"
                maxLength={255}
                required
              />
              <Input
                label="Organisation *"
                value={form.organization}
                onChange={(event) => update('organization', event.target.value)}
                placeholder="Nom de l'entreprise"
                maxLength={255}
                required
              />
              <Input
                label="Lieu"
                value={form.location}
                onChange={(event) => update('location', event.target.value)}
                placeholder="Ville ou région"
                maxLength={255}
              />
              <Select
                label="Type de lieu de travail"
                value={form.workplace_type}
                onChange={(event) => update('workplace_type', event.target.value)}
              >
                <option value="on_site">Présentiel</option>
                <option value="hybrid">Hybride</option>
                <option value="remote">Télétravail</option>
              </Select>
              <Select
                label="Type de contrat"
                value={form.employment_type}
                onChange={(event) => update('employment_type', event.target.value)}
              >
                <option value="full_time">Temps plein</option>
                <option value="part_time">Temps partiel</option>
                <option value="contract">Contrat</option>
                <option value="internship">Stage</option>
              </Select>
              <Select
                label="Niveau d'expérience"
                value={form.experience_level}
                onChange={(event) => update('experience_level', event.target.value)}
              >
                <option value="">Non précisé</option>
                <option value="junior">Junior</option>
                <option value="intermediate">Intermédiaire</option>
                <option value="senior">Senior</option>
                <option value="lead">Responsable / Lead</option>
              </Select>
              <Input
                label="Salaire minimum annuel"
                type="number"
                min="0"
                step="1000"
                value={form.salary_min}
                onChange={(event) => update('salary_min', event.target.value)}
              />
              <Input
                label="Salaire maximum annuel"
                type="number"
                min="0"
                step="1000"
                value={form.salary_max}
                onChange={(event) => update('salary_max', event.target.value)}
              />
              <Textarea
                label="Description du poste"
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                placeholder="Missions, contexte, responsabilités…"
                rows={6}
                containerClassName="sm:col-span-2"
                maxLength={20000}
              />
              <Textarea
                label="Responsabilités principales"
                value={form.responsibilities}
                onChange={(event) => update('responsibilities', event.target.value)}
                placeholder="Missions et responsabilités du poste"
                rows={4}
                containerClassName="sm:col-span-2"
                maxLength={20000}
              />
              {isEdit ? (
                <Select
                  label="Statut de l'offre"
                  value={form.status}
                  onChange={(event) => update('status', event.target.value)}
                >
                  <option value="ouverte">Ouverte</option>
                  <option value="en_pause">En pause</option>
                  <option value="cloturee">Clôturée</option>
                </Select>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Critères professionnels</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <CriteriaInput
                label="Critères obligatoires"
                hint="Compétences techniques, expérience, diplômes ou certifications directement liés au poste."
                values={form.required_criteria}
                onChange={(values) => update('required_criteria', values)}
                placeholder="Ex. Python, FastAPI, React, SQL…"
              />
              <CriteriaInput
                label="Critères préférentiels"
                hint="Éléments appréciables mais non indispensables. Aucun critère ne doit viser une caractéristique personnelle."
                values={form.preferred_criteria}
                onChange={(values) => update('preferred_criteria', values)}
                placeholder="Ex. Docker, Kubernetes, anglais technique…"
                tone="neutral"
              />
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link to="/recruiter/jobs">
              <Button variant="outline" type="button">
                Annuler
              </Button>
            </Link>
            <Button type="submit" icon={Save} loading={saving}>
              {isEdit ? 'Enregistrer les modifications' : "Publier l'offre"}
            </Button>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Suggestions assistées par IA</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs leading-relaxed text-ink-500">
                Des suggestions de critères professionnels peuvent être proposées à partir de l'intitulé et de
                la description. Elles ne sont jamais appliquées automatiquement.
              </p>
              <Button
                variant="outline"
                icon={Wand2}
                onClick={suggest}
                loading={suggesting}
                className="w-full"
              >
                Proposer des critères
              </Button>
              {suggestions ? (
                <div className="space-y-3 rounded-xl border border-brand-100 bg-brand-50/60 p-3">
                  <div className="flex items-start gap-2 text-[11px] leading-relaxed text-brand-800">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {suggestions.notice}
                  </div>
                  {[
                    ['required_criteria', 'Obligatoires'],
                    ['preferred_criteria', 'Préférentiels'],
                  ].map(([key, title]) =>
                    suggestions[key]?.length ? (
                      <div key={key}>
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
                          {title}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestions[key].map((value) => {
                            const alreadyAdded = form[key].some(
                              (item) => item.toLowerCase() === value.toLowerCase(),
                            )
                            return (
                              <button
                                key={value}
                                type="button"
                                onClick={() => addSuggestion(key, value)}
                                disabled={alreadyAdded}
                                className="inline-flex items-center gap-1 rounded-md border border-white bg-white px-2 py-1 text-[11px] font-medium text-ink-700 shadow-sm hover:border-brand-200 disabled:opacity-50"
                              >
                                {alreadyAdded ? <Check className="h-3 w-3 text-emerald-600" /> : <PlusIcon />}
                                {value}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ) : null,
                  )}
                  <p className="text-[10px] font-medium text-brand-700">
                    Relisez, modifiez puis confirmez chaque critère avant l'enregistrement.
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>IA responsable</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2 text-xs leading-relaxed text-ink-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                Les critères liés au genre, à l'âge, à l'origine, à la religion, à la santé, au handicap, à la
                situation familiale, à l'apparence ou à l'adresse sont refusés.
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Équité', 'Non-discrimination', 'Supervision humaine'].map((label) => (
                  <Badge key={label} tone="brand">
                    {label}
                  </Badge>
                ))}
              </div>
              <p className="text-[10px] leading-relaxed text-ink-400">
                La vérification par mots-clés ne constitue pas une évaluation complète d'équité.
              </p>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  )
}

function PlusIcon() {
  return <span className="text-brand-600">+</span>
}
