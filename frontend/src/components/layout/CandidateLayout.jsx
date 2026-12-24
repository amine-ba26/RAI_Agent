import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BriefcaseBusiness,
  FileText,
  LogOut,
  Menu,
  Settings,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { cn } from '../../utils/cn'
import { useToast } from '../ui/Toast'
import NotificationBell from '../ui/NotificationBell'
import ThemeToggle from '../ui/ThemeToggle'
import Sidebar from './Sidebar'

const items = [
  { to: '/candidate/offers', label: 'Offres', icon: BriefcaseBusiness },
  { to: '/candidate/applications', label: 'Candidatures', icon: FileText },
  { to: '/candidate/settings', label: 'Profil', icon: Settings },
]

function getTitle(pathname) {
  if (pathname.startsWith('/candidate/applications')) return 'Mes candidatures'
  if (pathname.startsWith('/candidate/settings')) return 'Mon profil'
  return "Offres d'emploi"
}

export default function CandidateLayout() {
  const { user, signOut } = useAuth()
  const toast = useToast()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('rai-candidate-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggleCollapse = () => {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem('rai-candidate-sidebar-collapsed', String(next))
      } catch {
        // The sidebar still collapses for this session when storage is unavailable.
      }
      return next
    })
  }

  const logout = async () => {
    const { error } = await signOut()
    if (error) toast.error('La déconnexion a échoué. Réessayez.')
  }

  return (
    <div className="min-h-screen bg-ink-50">
      <Sidebar
        items={items}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-200',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-64',
        )}
      >
        <header className="sticky top-0 z-30 border-b border-ink-200 bg-white/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="focus-ring rounded-lg p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900 lg:hidden"
                aria-label="Ouvrir le menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">
                  Espace candidat
                </p>
                <h1 className="truncate text-base font-semibold text-ink-900">
                  {getTitle(pathname)}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <NotificationBell />
              <ThemeToggle />
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold leading-tight text-ink-800">Candidat</p>
                <p className="max-w-40 truncate text-[10px] text-ink-500">
                  {user?.email || 'Espace personnel'}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-ink-200 bg-ink-50 text-ink-500">
                <UserRound className="h-4 w-4" />
              </div>
              <button
                type="button"
                onClick={logout}
                className="focus-ring rounded-lg p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900"
                aria-label="Déconnexion"
                title="Déconnexion"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-ink-200 bg-white px-4 py-4 pb-24 text-[11px] leading-relaxed text-ink-400 sm:px-6 lg:pb-4">
          <p className="mx-auto max-w-[1400px]">
            ResponsibleRecruit AI — espace personnel pour consulter vos offres et candidatures.
          </p>
        </footer>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="grid grid-cols-3">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors',
                    isActive ? 'text-brand-700' : 'text-ink-400 hover:text-ink-700',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-7 w-10 items-center justify-center rounded-lg',
                        isActive && 'bg-brand-50',
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
