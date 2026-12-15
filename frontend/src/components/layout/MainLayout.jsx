import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Header from './Header'
import MobileNavigation from './MobileNavigation'
import Sidebar from './Sidebar'
import { cn } from '../../utils/cn'

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('rai-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggleCollapse = () => {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem('rai-sidebar-collapsed', String(next))
      } catch {
        /* stockage local indisponible */
      }
      return next
    })
  }

  return (
    <div className="min-h-screen bg-ink-50">
      <Sidebar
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
        <Header onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet context={{ collapsed, toggleCollapse }} />
          </div>
        </main>
        <footer className="border-t border-ink-200 bg-white px-4 py-4 pb-24 text-[11px] leading-relaxed text-ink-400 sm:px-6 lg:pb-4">
          <p className="mx-auto max-w-[1400px]">
            ResponsibleRecruit AI — assistance documentaire. La décision finale appartient toujours à
            un recruteur humain.
          </p>
        </footer>
      </div>
      <MobileNavigation />
    </div>
  )
}
