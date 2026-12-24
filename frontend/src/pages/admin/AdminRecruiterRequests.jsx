import { useCallback, useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmationDialog from '../../components/ui/ConfirmationDialog'
import DataTable from '../../components/ui/Table'
import { api } from '../../services/api'
import { useToast } from '../../components/ui/Toast'
import { formatDate } from '../../utils/format'

export default function AdminRecruiterRequests() {
  const toast = useToast()
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [deciding, setDeciding] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRequests(await api.listRecruiterRequests())
    } catch (loadError) {
      setError(loadError.message || 'Impossible de charger les demandes recruteur.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const decide = async () => {
    if (!selectedRequest) return
    setDeciding(true)
    try {
      if (selectedRequest.action === 'approve') {
        await api.approveRecruiterRequest(selectedRequest.account.id)
        toast.success(
          'La demande est approuvée. Le recruteur devra se reconnecter pour actualiser ses droits.',
        )
      } else {
        await api.rejectRecruiterRequest(selectedRequest.account.id)
        toast.success('La demande a été refusée.')
      }
      setRequests((current) =>
        current.filter((request) => request.id !== selectedRequest.account.id),
      )
      setSelectedRequest(null)
    } catch (decisionError) {
      toast.error(decisionError.message || 'La décision n’a pas pu être enregistrée.')
    } finally {
      setDeciding(false)
    }
  }

  const columns = [
    {
      key: 'full_name',
      header: 'Demandeur',
      sortable: true,
      sortValue: (request) => request.full_name || request.email || '',
      render: (request) => (
        <div className="min-w-40">
          <p className="font-medium text-ink-900">{request.full_name || 'Nom non renseigné'}</p>
          <p className="mt-0.5 text-xs text-ink-500">{request.email || 'E-mail indisponible'}</p>
        </div>
      ),
    },
    {
      key: 'company_name',
      header: 'Organisation',
      sortable: true,
      render: (request) => (
        <div>
          <p>{request.company_name || '—'}</p>
          {request.industry ? <p className="mt-0.5 text-xs text-ink-500">{request.industry}</p> : null}
          {request.company_website ? (
            <a
              href={request.company_website}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 block max-w-48 truncate text-xs text-brand-700 hover:underline"
            >
              {request.company_website}
            </a>
          ) : null}
        </div>
      ),
    },
    {
      key: 'email_confirmed',
      header: 'E-mail',
      sortable: true,
      sortValue: (request) => Number(request.email_confirmed),
      render: (request) => (
        <Badge tone={request.email_confirmed ? 'success' : 'warning'}>
          {request.email_confirmed ? 'Confirmé' : 'À confirmer'}
        </Badge>
      ),
    },
    {
      key: 'created_at',
      header: 'Demande reçue',
      sortable: true,
      render: (request) => formatDate(request.created_at),
    },
    {
      key: 'actions',
      header: 'Décision',
      className: 'text-right',
      render: (request) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="soft"
            size="sm"
            icon={Check}
            disabled={!request.email_confirmed}
            onClick={() => setSelectedRequest({ account: request, action: 'approve' })}
            aria-label={`Approuver la demande de ${request.email || request.full_name}`}
            title={!request.email_confirmed ? 'L’adresse e-mail doit être confirmée' : undefined}
          >
            Approuver
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={X}
            onClick={() => setSelectedRequest({ account: request, action: 'reject' })}
            aria-label={`Refuser la demande de ${request.email || request.full_name}`}
          >
            Refuser
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Demandes de compte recruteur"
        description="Vérifiez l’adresse e-mail et l’organisation avant d’accorder un accès recruteur."
        actions={
          <Button variant="outline" onClick={load} loading={loading}>
            Actualiser
          </Button>
        }
      />
      {error ? <Alert tone="danger" title="Demandes indisponibles">{error}</Alert> : null}
      <DataTable
        columns={columns}
        data={requests}
        loading={loading}
        searchKeys={['full_name', 'email', 'company_name', 'industry']}
        searchPlaceholder="Nom, e-mail ou organisation"
        emptyTitle="Aucune demande en attente"
        emptyDescription="Les nouvelles demandes recruteur apparaîtront ici."
        initialPageSize={10}
      />

      <ConfirmationDialog
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        onConfirm={decide}
        loading={deciding}
        danger={selectedRequest?.action === 'reject'}
        title={selectedRequest?.action === 'approve' ? 'Approuver cette demande ?' : 'Refuser cette demande ?'}
        confirmLabel={selectedRequest?.action === 'approve' ? 'Approuver' : 'Refuser'}
        description={
          selectedRequest?.action === 'approve'
            ? `Le compte ${selectedRequest?.account.email || ''} recevra le rôle recruteur et pourra accéder aux candidatures et aux offres.`
            : `La demande de ${selectedRequest?.account.email || 'ce compte'} sera refusée et l’accès recruteur restera bloqué.`
        }
      />
    </div>
  )
}
