import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { BriefcaseBusiness, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { supabaseConfigured } from '../services/supabase'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

export default function Login() {
  const { user, role, signIn, signUpCandidate, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [registering, setRegistering] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (loading) return null
  if (user) {
    return <Navigate to={role === 'recruiter' ? '/' : '/espace-candidat'} replace />
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = registering
        ? await signUpCandidate(email.trim(), password, displayName.trim())
        : await signIn(email.trim(), password)
      if (result.error) throw result.error
      if (registering && !result.data.session) {
        setNotice('Compte créé. Vérifiez votre adresse e-mail pour terminer l’inscription.')
        setRegistering(false)
        return
      }
      if (registering) {
        navigate('/espace-candidat', { replace: true })
      } else {
        const destination = location.state?.from?.pathname
        const signedInRole = result.data.user?.app_metadata?.role === 'recruiter'
          ? 'recruiter'
          : 'candidate'
        navigate(destination || (signedInRole === 'recruiter' ? '/' : '/espace-candidat'), {
          replace: true,
        })
      }
    } catch (submitError) {
      setError(submitError.message || 'Connexion impossible. Vérifiez vos identifiants.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-50 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-7 shadow-card sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink-900">ResponsibleRecruit AI</p>
            <p className="text-xs text-ink-500">Votre espace recrutement responsable</p>
          </div>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
          {registering ? 'Créer un compte candidat' : 'Bienvenue'}
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          {registering
            ? 'Créez un compte pour consulter les offres et suivre vos candidatures.'
            : 'Connectez-vous à votre espace candidat ou recruteur.'}
        </p>

        {!supabaseConfigured ? (
          <Alert tone="warning" className="mt-5" title="Configuration requise">
            Ajoutez l’URL et la clé publique Supabase dans <code>frontend/.env</code>, puis relancez
            le serveur frontend.
          </Alert>
        ) : null}
        {error ? <Alert tone="danger" className="mt-5">{error}</Alert> : null}
        {notice ? <Alert tone="success" className="mt-5">{notice}</Alert> : null}

        <form onSubmit={submit} className="mt-6 space-y-4">
          {registering ? (
            <Input
              label="Nom"
              autoComplete="name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              required
              maxLength={120}
            />
          ) : null}
          <Input
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Input
            label="Mot de passe"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />
          <Button type="submit" className="w-full" loading={busy} disabled={!supabaseConfigured}>
            {registering ? 'Créer mon compte' : 'Se connecter'}
          </Button>
        </form>

        <button
          type="button"
          onClick={() => {
            setRegistering((value) => !value)
            setError('')
            setNotice('')
          }}
          className="focus-ring mt-5 w-full rounded-lg py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          {registering ? 'Déjà inscrit ? Se connecter' : 'Candidat ? Créer un compte'}
        </button>

        {!registering ? (
          <div className="mt-5 flex items-center justify-center gap-2 border-t border-ink-100 pt-5 text-xs text-ink-500">
            <BriefcaseBusiness className="h-4 w-4" />
            <span>Les comptes recruteur sont créés par l’administrateur.</span>
          </div>
        ) : null}
        <p className="mt-5 text-center text-[11px] leading-relaxed text-ink-400">
          Les décisions de candidature sont prises par les recruteurs, jamais par l’assistant IA.
        </p>
        <Link to="/" className="sr-only">Retour à l’accueil</Link>
      </section>
    </main>
  )
}
