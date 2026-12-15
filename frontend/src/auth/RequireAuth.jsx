import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

export default function RequireAuth({ role, children }) {
  const { user, role: userRole, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-50 text-sm text-ink-500">
        Chargement de votre espace…
      </div>
    )
  }
  if (!user) return <Navigate to="/connexion" replace state={{ from: location }} />
  if (role && userRole !== role) {
    return <Navigate to={userRole === 'recruiter' ? '/' : '/espace-candidat'} replace />
  }
  return children
}
