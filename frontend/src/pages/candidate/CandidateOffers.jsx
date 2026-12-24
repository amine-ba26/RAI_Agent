import { useEffect, useMemo, useState } from 'react'
import { MapPin, Search, Send } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../services/api'
import { formatDate } from '../../utils/format'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import { Card, CardContent } from '../../components/ui/Card'

export default function CandidateOffers() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.listCandidateJobs(), api.listMyApplications()])
      .then(([jobData, appData]) => { setJobs(jobData); setApplications(appData) })
      .finally(() => setLoading(false))
  }, [])

  const applied = useMemo(() => new Set(applications.map((item) => item.job_id)), [applications])
  const filtered = jobs.filter((job) => `${job.title} ${job.organization} ${job.location}`.toLowerCase().includes(search.toLowerCase()))

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Espace candidat</p>
        <h1 className="mt-1 text-2xl font-semibold text-ink-950">Découvrez les offres</h1>
      </div>
      <div className="mb-5 flex max-w-xl items-center gap-2 rounded-xl border border-ink-200 bg-white px-3">
        <Search className="h-4 w-4 text-ink-400" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Poste, entreprise ou lieu" className="h-11 flex-1 bg-transparent text-sm outline-none" />
      </div>
      {loading ? <div className="grid gap-4 md:grid-cols-2">{[1,2,3].map((item) => <div key={item} className="h-52 animate-pulse rounded-xl bg-ink-100" />)}</div> : null}
      {!loading && filtered.length === 0 ? <Card><CardContent className="py-12 text-center text-sm text-ink-500">Aucune offre ne correspond à votre recherche.</CardContent></Card> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((job) => (
          <Card key={job.id}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-ink-950">{job.title}</h2>
                  <p className="mt-1 text-sm text-ink-500">{job.organization}</p>
                </div>
                {applied.has(job.id) ? <Badge tone="success">Déposée</Badge> : <Badge tone="neutral">Ouverte</Badge>}
              </div>
              {job.location ? <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-500"><MapPin className="h-3.5 w-3.5" />{job.location}</p> : null}
              {(job.employment_type || job.workplace_type || job.salary_min != null || job.salary_max != null) ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {job.employment_type ? <Badge tone="neutral">{job.employment_type.replaceAll('_', ' ')}</Badge> : null}
                  {job.workplace_type ? <Badge tone="neutral">{job.workplace_type.replaceAll('_', ' ')}</Badge> : null}
                  {job.salary_min != null || job.salary_max != null ? (
                    <Badge tone="neutral">
                      {[job.salary_min, job.salary_max]
                        .filter((amount) => amount != null)
                        .map((amount) => new Intl.NumberFormat('fr-FR').format(amount))
                        .join(' – ')}{' '}
                      {job.salary_currency || 'EUR'}
                    </Badge>
                  ) : null}
                </div>
              ) : null}
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600">{job.description || 'Poste à pourvoir.'}</p>
              {job.required_criteria?.length ? <div className="mt-4 flex flex-wrap gap-1.5">{job.required_criteria.slice(0,5).map((item) => <Badge key={item} tone="neutral">{item}</Badge>)}</div> : null}
              <div className="mt-5 flex items-center justify-between">
                <span className="text-xs text-ink-400">Publiée le {formatDate(job.created_at)}</span>
                <Button size="sm" icon={Send} disabled={applied.has(job.id)} onClick={() => navigate(`/candidate/offers/${job.id}/apply`)}>
                  {applied.has(job.id) ? 'Candidature envoyée' : 'Postuler'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
