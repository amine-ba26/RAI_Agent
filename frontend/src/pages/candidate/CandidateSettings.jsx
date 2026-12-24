import { useEffect, useState } from 'react'
import { api } from '../../services/api'
import Input from '../../components/ui/Input'
import Textarea from '../../components/ui/Textarea'
import Button from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'

export default function CandidateSettings() {
  const [profile, setProfile] = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => { api.getCandidateProfile().then(setProfile) }, [])
  const set = (field, value) => setProfile((current) => ({ ...current, [field]: value }))
  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try { await api.updateCandidateProfile(profile); setSaved(true); window.setTimeout(() => setSaved(false), 2500) } finally { setSaving(false) }
  }
  return (
    <form onSubmit={save}>
      <div className="mb-6"><p className="text-xs font-semibold uppercase text-brand-700">Compte</p><h1 className="mt-1 text-2xl font-semibold text-ink-950">Profil professionnel</h1></div>
      <Card><CardContent className="grid gap-4 p-5 sm:grid-cols-2">
        <Input label="Nom complet" value={profile.full_name || ''} onChange={(event) => set('full_name', event.target.value)} />
        <Input label="E-mail" type="email" value={profile.email || ''} onChange={(event) => set('email', event.target.value)} />
        <Input label="Téléphone" value={profile.phone || ''} onChange={(event) => set('phone', event.target.value)} />
        <Input label="Localisation" value={profile.location || ''} onChange={(event) => set('location', event.target.value)} />
        <Input label="Titre professionnel" value={profile.headline || ''} onChange={(event) => set('headline', event.target.value)} className="sm:col-span-2" />
        <Textarea label="Présentation" value={profile.biography || ''} onChange={(event) => set('biography', event.target.value)} className="sm:col-span-2" />
        <Input label="LinkedIn" value={profile.linkedin_url || ''} onChange={(event) => set('linkedin_url', event.target.value)} />
        <Input label="Portfolio" value={profile.portfolio_url || ''} onChange={(event) => set('portfolio_url', event.target.value)} />
        <Input label="Compétences (séparées par des virgules)" value={(profile.skills || []).join(', ')} onChange={(event) => set('skills', event.target.value.split(',').map((item) => item.trim()).filter(Boolean))} className="sm:col-span-2" />
      </CardContent></Card>
      <div className="mt-5 flex justify-end"><Button type="submit" loading={saving}>{saved ? 'Profil enregistré' : 'Enregistrer le profil'}</Button></div>
    </form>
  )
}
