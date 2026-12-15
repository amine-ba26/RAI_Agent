import { cn } from '../../utils/cn'

export function Card({ children, className, hover = false, ...props }) {
  return (
    <div
      className={cn(
        'surface',
        hover && 'transition-shadow duration-200 hover:shadow-card-hover',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ children, className, action }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4', className)}>
      <div className="min-w-0">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function CardTitle({ children, className }) {
  return <h3 className={cn('text-sm font-semibold text-ink-900', className)}>{children}</h3>
}

export function CardDescription({ children, className }) {
  return <p className={cn('mt-1 text-xs leading-relaxed text-ink-500', className)}>{children}</p>
}

export function CardContent({ children, className }) {
  return <div className={cn('px-5 py-4', className)}>{children}</div>
}

export function CardFooter({ children, className }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 border-t border-ink-100 px-5 py-3', className)}>
      {children}
    </div>
  )
}
