import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { BriefcaseBusiness, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { getUserRole, useAuth } from '../auth/AuthContext'
import { supabaseConfigured } from '../services/supabase'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

export default function Login() {
  const {
    user,
    role,
    signIn,
    signUpCandidate,
    resendSignupConfirmation,
    loading,
    authError,
  } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [registering, setRegistering] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(() => location.state?.notice || '')
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState(
    () => location.state?.pendingConfirmationEmail || '',
  )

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
        setPendingConfirmationEmail(email.trim())
        setNotice(
          result.data.user?.identities?.length === 0
            ? 'Un compte peut déjà être associé à cette adresse. Connectez-vous ou demandez un nouveau lien de confirmation.'
            : 'Compte créé. Confirmez votre adresse e-mail depuis le lien reçu avant de vous connecter.',
        )
        setRegistering(false)
        return
      }
      if (registering) {
        navigate('/candidate/offers', { replace: true })
      } else {
        const destination = location.state?.from?.pathname
        const signedInRole = getUserRole(result.data.user)
        const roleDestination = {
          admin: '/admin/dashboard',
          recruiter: '/recruiter/applications',
          recruiter_pending: '/recruiter/pending',
          recruiter_rejected: '/recruiter/rejected',
          candidate: '/candidate/offers',
        }[signedInRole]
        navigate(
          ['recruiter_pending', 'recruiter_rejected'].includes(signedInRole)
            ? roleDestination
            : destination || roleDestination,
          { replace: true },
        )
      }
    } catch (submitError) {
      if (
        !registering &&
        (submitError.code === 'email_not_confirmed' ||
          submitError.message?.toLowerCase().includes('email not confirmed'))
      ) {
        setPendingConfirmationEmail(email.trim())
        setNotice('Votre adresse e-mail n’est pas encore confirmée. Utilisez le lien reçu ou demandez-en un nouveau.')
      } else {
        setError(submitError.message || 'Connexion impossible. Vérifiez vos identifiants.')
      }
    } finally {
      setBusy(false)
    }
  }

  const resendConfirmation = async () => {
    if (!pendingConfirmationEmail) return
    setBusy(true)
    setError('')
    try {
      const { error: resendError } = await resendSignupConfirmation(pendingConfirmationEmail)
      if (resendError) throw resendError
      setNotice(`Un nouveau lien de confirmation a été envoyé à ${pendingConfirmationEmail}.`)
    } catch (resendError) {
      setError(resendError.message || "Impossible d'envoyer un nouveau lien de confirmation.")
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
            : 'Connectez-vous à votre espace candidat, recruteur ou administrateur.'}
        </p>

        {!supabaseConfigured ? (
          <Alert tone="warning" className="mt-5" title="Configuration requise">
            Ajoutez l’URL et la clé publique Supabase dans <code>frontend/.env</code>, puis relancez
            le serveur frontend.
          </Alert>
        ) : null}
        {authError ? <Alert tone="danger" className="mt-5" title="Session indisponible">{authError}</Alert> : null}
        {error ? <Alert tone="danger" className="mt-5">{error}</Alert> : null}
        {notice ? (
          <Alert tone={pendingConfirmationEmail ? 'warning' : 'success'} className="mt-5">
            {notice}
            {pendingConfirmationEmail ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={resendConfirmation}
                loading={busy}
              >
                Renvoyer le lien de confirmation
              </Button>
            ) : null}
          </Alert>
        ) : null}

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
            type={showPassword ? 'text' : 'password'}
            autoComplete={registering ? 'new-password' : 'current-password'}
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
          <Button type="submit" className="w-full" loading={busy} disabled={!supabaseConfigured}>
            {registering ? 'Créer mon compte' : 'Se connecter'}
          </Button>
        </form>

        <button
          type="button"
          onClick={() => {
            setRegistering((value) => !value)
            setShowPassword(false)
            setError('')
            setNotice('')
            setPendingConfirmationEmail('')
          }}
          className="focus-ring mt-5 w-full rounded-lg py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          {registering ? 'Déjà inscrit ? Se connecter' : 'Candidat ? Créer un compte'}
        </button>

        {!registering ? (
          <div className="mt-5 border-t border-ink-100 pt-5 text-center">
            <p className="mb-2 flex items-center justify-center gap-2 text-xs text-ink-500">
              <BriefcaseBusiness className="h-4 w-4" />
              Vous êtes recruteur ?
            </p>
            <Link
              to="/recruiter/register"
              className="focus-ring rounded-lg px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
            >
              Demander un compte recruteur
            </Link>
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
