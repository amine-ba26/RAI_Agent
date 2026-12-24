import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'
import { ADMIN_NAV_ITEMS } from '../../utils/constants'
import { cn } from '../../utils/cn'

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('rai-admin-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggleCollapse = () => {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem('rai-admin-sidebar-collapsed', String(next))
      } catch {}
      return next
    })
  }

  return (
    <div className="min-h-screen bg-ink-50">
      <Sidebar
        items={ADMIN_NAV_ITEMS}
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
        <Header onOpenMobile={() => setMobileOpen(true)} roleLabel="Administrateur" />
        <main className="flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-ink-200 bg-white px-4 py-4 text-[11px] leading-relaxed text-ink-400 sm:px-6">
          <p className="mx-auto max-w-[1400px]">
            ResponsibleRecruit AI — administration des comptes et validation des demandes d'accès.
          </p>
        </footer>
      </div>
    </div>
  )
}
