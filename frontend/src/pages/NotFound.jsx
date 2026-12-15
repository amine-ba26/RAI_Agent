import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import Button from '../components/ui/Button'
import { Card } from '../components/ui/Card'

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md px-6 py-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-ink-200 bg-ink-50 text-ink-400">
          <Compass className="h-5 w-5" />
        </div>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-brand-700">Erreur 404</p>
        <h2 className="mt-1 text-lg font-semibold text-ink-900">Page introuvable</h2>
        <p className="mt-2 text-xs leading-relaxed text-ink-500">
          Cette page n'existe pas ou a été déplacée. Revenez au tableau de bord pour poursuivre.
        </p>
        <Link to="/" className="mt-5 inline-block">
          <Button icon={ArrowLeft}>Retour au tableau de bord</Button>
        </Link>
      </Card>
    </div>
  )
}
