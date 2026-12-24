import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogOut, Menu, ShieldCheck, UserRound } from 'lucide-react'
import { ADMIN_NAV_ITEMS, NAV_ITEMS } from '../../utils/constants'
import { useAuth } from '../../auth/AuthContext'
import Button from '../ui/Button'
import { useToast } from '../ui/Toast'
import NotificationBell from '../ui/NotificationBell'
import ThemeToggle from '../ui/ThemeToggle'

function resolveTitle(pathname) {
  if (pathname === '/recruiter/applications') return 'Candidatures'
  const direct = [...NAV_ITEMS, ...ADMIN_NAV_ITEMS].find(
    (item) => item.to !== '/' && pathname === item.to,
  )
  if (direct) return direct.label
  if (pathname === '/admin') return "Vue d'ensemble"
  if (pathname === '/recruiter/jobs/new') return 'Nouvelle offre'
  if (pathname.endsWith('/edit')) return "Modifier l'offre"
  if (pathname.startsWith('/recruiter/jobs/')) return "Détail de l'offre"
  if (pathname.startsWith('/recruiter/applications/')) return 'Détail de la candidature'
  if (pathname.startsWith('/recruiter/assistant')) return 'Assistant IA'
  if (pathname.startsWith('/offres/nouvelle')) return 'Nouvelle offre'
  if (pathname.startsWith('/offres/') && pathname.endsWith('/modifier')) return "Modifier l'offre"
  if (pathname.startsWith('/offres/')) return "Détail de l'offre"
  if (pathname.startsWith('/candidatures/')) return 'Détail de la candidature'
  if (pathname.startsWith('/candidatures')) return 'Candidatures'
  if (pathname.startsWith('/assistant')) return 'Assistant IA'
  return 'ResponsibleRecruit AI'
}

export default function Header({ onOpenMobile, roleLabel = 'Recruteur' }) {
  const location = useLocation()
  const { user, signOut, authError } = useAuth()
  const toast = useToast()
  const title = resolveTitle(location.pathname)
  useEffect(() => {
    if (authError) toast.error(authError, 'Problème de session')
  }, [authError, toast])

  const logout = async () => {
    const { error } = await signOut()
    if (error) toast.error('La déconnexion a échoué. Réessayez.')
  }

  return (
    <header className="sticky top-0 z-30 border-b border-ink-200 bg-white/90 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobile}
            className="focus-ring rounded-lg p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900 lg:hidden"
            aria-label="Ouvrir le menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">
              {roleLabel === 'Administrateur' ? 'Espace administration' : 'Espace de recrutement'}
            </p>
            <h1 className="truncate text-base font-semibold text-ink-900">{title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <ThemeToggle />
          <div className="hidden text-right sm:block">
            <p className="text-xs font-semibold leading-tight text-ink-800">{roleLabel}</p>
            <p className="flex items-center justify-end gap-1 text-[10px] text-ink-500">
              <ShieldCheck className="h-2.5 w-2.5 text-brand-600" />
              <span className="max-w-40 truncate">{user?.email || 'Validation humaine'}</span>
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-ink-200 bg-ink-50 text-ink-500">
            <UserRound className="h-4 w-4" />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={LogOut}
            onClick={logout}
            aria-label={`Déconnexion${user?.email ? ` de ${user.email}` : ''}`}
          >
            <span className="hidden sm:inline">Déconnexion</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
