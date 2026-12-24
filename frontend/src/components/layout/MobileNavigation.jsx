import { NavLink } from 'react-router-dom'
import {
  BriefcaseBusiness,
  MessagesSquare,
  Settings,
  UsersRound,
} from 'lucide-react'
import { cn } from '../../utils/cn'

const ITEMS = [
  { to: '/recruiter/applications', label: 'Candidats', icon: UsersRound, end: true },
  { to: '/recruiter/jobs', label: 'Offres', icon: BriefcaseBusiness },
  { to: '/recruiter/assistant', label: 'Assistant', icon: MessagesSquare },
  { to: '/recruiter/settings', label: 'Réglages', icon: Settings },
]

export default function MobileNavigation() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="grid grid-cols-4">
        {ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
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
  )
}
