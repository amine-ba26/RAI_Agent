import {
  AlertTriangle,
  Ban,
  Eye,
  History,
  Lightbulb,
  Lock,
  Scale,
  UserCheck,
} from 'lucide-react'
import { Card } from '../ui/Card'

const ICONS = {
  Scale,
  Ban,
  Eye,
  Lightbulb,
  UserCheck,
  Lock,
  History,
  AlertTriangle,
}

export default function PrincipleCard({ title, description, icon }) {
  const Icon = ICONS[icon] || Scale
  return (
    <Card className="p-4" hover>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
        <Icon className="h-4 w-4" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-ink-900">{title}</h3>
      <p className="mt-1.5 text-[11px] leading-relaxed text-ink-500">{description}</p>
    </Card>
  )
}
