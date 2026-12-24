import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'

export default function RecruiterPendingApproval() {
  const { user, role, signOut } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const rejected = role === 'recruiter_rejected'
  const rejectionReason = user?.app_metadata?.recruiter_request_reason

  const returnToLogin = async () => {
    setBusy(true)
    setError('')
    try {
      const { error: signOutError } = await signOut()
      if (signOutError) throw signOutError
      navigate('/connexion', { replace: true })
    } catch (signOutError) {
      setError(signOutError.message || 'La déconnexion a échoué.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-50 px-4 py-10">
      <section className="w-full max-w-lg space-y-5 rounded-2xl border border-ink-200 bg-white p-7 shadow-card sm:p-9">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink-900">
              {rejected ? 'Demande de compte refusée' : 'Demande en cours de validation'}
            </p>
            <p className="text-xs text-ink-500">{user?.email}</p>
          </div>
        </div>
        <Alert
          tone={rejected ? 'danger' : 'info'}
          title={rejected ? 'Accès recruteur non accordé' : 'Accès recruteur en attente'}
        >
          {rejected
            ? 'Après examen, un administrateur a refusé cette demande de compte recruteur.'
            : 'Votre demande a été enregistrée. Un administrateur doit vérifier les informations de votre organisation et approuver votre compte avant que l’espace recruteur soit accessible.'}
          {rejected && rejectionReason ? (
            <p className="mt-2"><strong>Motif :</strong> {rejectionReason}</p>
          ) : null}
        </Alert>
        <p className="text-xs leading-relaxed text-ink-500">
          {rejected
            ? 'Contactez l’équipe responsable si vous pensez qu’il s’agit d’une erreur.'
            : 'Après approbation, déconnectez-vous puis reconnectez-vous pour actualiser vos droits.'}
        </p>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button
          variant="outline"
          className="w-full"
          icon={LogOut}
          onClick={returnToLogin}
          loading={busy}
        >
          Retour à la connexion
        </Button>
      </section>
    </main>
  )
}
