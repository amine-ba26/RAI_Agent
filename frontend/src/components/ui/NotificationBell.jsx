import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { api } from '../../services/api'

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [notifications, setNotifications] = useState([])

  const load = async () => {
    try {
      const [items, unread] = await Promise.all([api.listNotifications(), api.notificationCount()])
      setNotifications(items)
      setCount(unread.count || 0)
    } catch {
      setNotifications([])
    }
  }

  useEffect(() => {
    load()
    const timer = window.setInterval(load, 30000)
    return () => window.clearInterval(timer)
  }, [])

  const markAll = async () => {
    await api.markAllNotificationsRead().catch(() => null)
    setCount(0)
    setNotifications((items) => items.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })))
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} className="focus-ring relative flex h-9 w-9 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100" aria-label="Notifications">
        <Bell className="h-4 w-4" />
        {count > 0 ? <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold text-white">{count}</span> : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-50 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-ink-200 bg-white p-2 shadow-xl">
          <div className="flex items-center justify-between px-2 py-1"><p className="text-sm font-semibold">Notifications</p><button type="button" onClick={markAll} className="text-xs text-brand-700">Tout lire</button></div>
          <div className="mt-1 max-h-80 overflow-y-auto">
            {notifications.length === 0 ? <p className="px-3 py-8 text-center text-xs text-ink-400">Aucune notification.</p> : notifications.map((item) => (
              <button type="button" key={item.id} onClick={async () => { await api.markNotificationRead(item.id); setCount((value) => Math.max(0, value - (item.read_at ? 0 : 1))); setOpen(false) }} className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-ink-50">
                <p className="text-xs font-semibold text-ink-900">{item.title}</p><p className="mt-1 text-xs text-ink-500">{item.message}</p>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
