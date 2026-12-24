import { NavLink } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ShieldCheck, X } from 'lucide-react'
import { NAV_ITEMS } from '../../utils/constants'
import { cn } from '../../utils/cn'

function NavItems({ items, collapsed = false, onNavigate }) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                collapsed && 'justify-center px-2',
                isActive
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-brand-600" />
                ) : null}
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] shrink-0',
                    isActive ? 'text-brand-600' : 'text-ink-400 group-hover:text-ink-600',
                  )}
                />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}

function Brand({ collapsed = false }) {
  return (
    <div className={cn('flex items-center gap-2.5 px-5 py-5', collapsed && 'justify-center px-2')}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
        <ShieldCheck className="h-5 w-5" />
      </div>
      {!collapsed ? (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight text-ink-900">
            ResponsibleRecruit
          </p>
          <p className="text-[11px] font-medium uppercase tracking-wider text-brand-600">AI</p>
        </div>
      ) : null}
    </div>
  )
}

export default function Sidebar({
  items = NAV_ITEMS,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-ink-200 bg-white transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        <Brand collapsed={collapsed} />
        <NavItems items={items} collapsed={collapsed} />
        <div className={cn('border-t border-ink-100 p-3', collapsed && 'px-2')}>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="focus-ring flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink-500 hover:bg-ink-50 hover:text-ink-800"
            aria-label={collapsed ? 'Déplier la navigation' : 'Replier la navigation'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            {!collapsed ? <span>Replier</span> : null}
          </button>
        </div>
      </aside>

      <div
        className={cn(
          'fixed inset-0 z-50 lg:hidden',
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        aria-hidden={!mobileOpen}
      >
        <div
          className={cn(
            'absolute inset-0 bg-ink-950/40 transition-opacity',
            mobileOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={onCloseMobile}
        />
        <aside
          className={cn(
            'absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-ink-200 bg-white shadow-2xl transition-transform duration-200',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <div className="flex items-center justify-between pr-3">
            <Brand />
            <button
              type="button"
              onClick={onCloseMobile}
              className="focus-ring rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
              aria-label="Fermer le menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <NavItems items={items} onNavigate={onCloseMobile} />
        </aside>
      </div>
    </>
  )
}
