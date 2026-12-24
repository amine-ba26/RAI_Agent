import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, BriefcaseBusiness, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { supabaseConfigured } from '../services/supabase'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

export default function RecruiterRegistration() {
  const { user, role, signUpRecruiter, signOut, loading } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    companyName: '',
    industry: '',
    companyWebsite: '',
  })
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (loading) return null
  if (user) {
    const destinations = {
      admin: '/admin/dashboard',
      recruiter: '/recruiter/applications',
      recruiter_pending: '/recruiter/pending',
      recruiter_rejected: '/recruiter/rejected',
      candidate: '/candidate/offers',
    }
    const destination = destinations[role] || '/candidate/offers'
    return <Navigate to={destination} replace />
  }

  const update = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data, error: signupError } = await signUpRecruiter(
        form.email.trim(),
        password,
        {
          ...form,
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          companyName: form.companyName.trim(),
          industry: form.industry.trim(),
          companyWebsite: form.companyWebsite.trim(),
        },
      )
      if (signupError) throw signupError
      const accountMayExist = data.user?.identities?.length === 0

      if (data.session) {
        const { error: signOutError } = await signOut()
        if (signOutError) throw signOutError
      }

      navigate('/connexion', {
        replace: true,
        state: {
          notice: accountMayExist
            ? 'Un compte peut déjà être associé à cette adresse. Connectez-vous ou demandez un nouveau lien de confirmation. Les demandes recruteur restent soumises à validation administrative.'
            : data.session
              ? 'Votre demande de compte recruteur a été envoyée. L’accès sera activé après validation par un administrateur.'
              : 'Compte créé. Confirmez votre adresse e-mail depuis le lien reçu. Votre demande sera examinée avant l’activation de l’accès recruteur.',
          pendingConfirmationEmail: data.session ? '' : form.email.trim(),
        },
      })
    } catch (signupError) {
      setError(signupError.message || 'Impossible de créer la demande de compte recruteur.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-50 px-4 py-10">
      <section className="w-full max-w-xl rounded-2xl border border-ink-200 bg-white p-7 shadow-card sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
            <BriefcaseBusiness className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink-900">ResponsibleRecruit AI</p>
            <p className="text-xs text-ink-500">Demande de compte recruteur</p>
          </div>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
          Créer un compte recruteur
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          Renseignez vos coordonnées et celles de votre organisation. Un administrateur vérifiera
          votre demande avant d’activer l’accès recruteur.
        </p>

        {!supabaseConfigured ? (
          <Alert tone="warning" className="mt-5" title="Configuration requise">
            Ajoutez l’URL et la clé publique Supabase dans <code>frontend/.env</code>, puis relancez
            le serveur frontend.
          </Alert>
        ) : null}
        {error ? <Alert tone="danger" className="mt-5">{error}</Alert> : null}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Input
            label="Nom complet *"
            autoComplete="name"
            value={form.fullName}
            onChange={(event) => update('fullName', event.target.value)}
            maxLength={255}
            required
          />
          <Input
            label="Adresse e-mail *"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            required
          />
          <Input
            label="Téléphone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
            maxLength={64}
          />
          <Input
            label="Nom de l’organisation *"
            autoComplete="organization"
            value={form.companyName}
            onChange={(event) => update('companyName', event.target.value)}
            maxLength={255}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Secteur d’activité"
              value={form.industry}
              onChange={(event) => update('industry', event.target.value)}
              maxLength={255}
            />
            <Input
              label="Site web de l’organisation"
              type="url"
              autoComplete="url"
              value={form.companyWebsite}
              onChange={(event) => update('companyWebsite', event.target.value)}
              maxLength={512}
            />
          </div>
          <Input
            label="Mot de passe *"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                aria-pressed={showPassword}
                title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          <div className="flex items-start gap-2 rounded-lg border border-ink-200 bg-ink-50 p-3 text-xs leading-relaxed text-ink-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            La création du compte ne donne pas immédiatement accès aux données recruteur. Un
            administrateur doit approuver la demande après vérification.
          </div>
          <Button type="submit" className="w-full" loading={busy} disabled={!supabaseConfigured}>
            Envoyer ma demande
          </Button>
        </form>

        <Link
          to="/connexion"
          className="focus-ring mt-5 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à la connexion
        </Link>
      </section>
    </main>
  )
}
