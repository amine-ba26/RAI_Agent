import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { cn } from '../../utils/cn'

const ToastContext = createContext(null)

const TONES = {
  success: { icon: CheckCircle2, className: 'border-emerald-200 text-emerald-700', iconClass: 'text-emerald-600' },
  error: { icon: XCircle, className: 'border-rose-200 text-rose-700', iconClass: 'text-rose-600' },
  info: { icon: Info, className: 'border-sky-200 text-sky-700', iconClass: 'text-sky-600' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const remove = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (message, tone = 'info', title) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`
      setToasts((current) => [...current, { id, message, tone, title }])
      window.setTimeout(() => remove(id), 6000)
    },
    [remove],
  )

  const value = useMemo(
    () => ({
      toast: push,
      success: (message, title) => push(message, 'success', title),
      error: (message, title) => push(message, 'error', title),
      info: (message, title) => push(message, 'info', title),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-3 top-3 z-[60] flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 sm:right-5 sm:top-5">
        {toasts.map((toast) => {
          const config = TONES[toast.tone] || TONES.info
          const Icon = config.icon
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                'pointer-events-auto flex animate-slide-in items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-soft',
                config.className,
              )}
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', config.iconClass)} />
              <div className="min-w-0 flex-1">
                {toast.title ? (
                  <p className="text-xs font-semibold text-ink-900">{toast.title}</p>
                ) : null}
                <p className="text-xs leading-relaxed text-ink-600">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => remove(toast.id)}
                className="rounded p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                aria-label="Fermer la notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast doit être utilisé dans un ToastProvider.')
  }
  return context
}
