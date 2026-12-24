import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, CheckCircle2 } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmationDialog from '../../components/ui/ConfirmationDialog'
import DataTable from '../../components/ui/Table'
import { api } from '../../services/api'
import { useToast } from '../../components/ui/Toast'
import { formatDate } from '../../utils/format'

const ROLE_LABELS = {
  admin: 'Administrateur',
  candidate: 'Candidat',
  recruiter: 'Recruteur',
  recruiter_pending: 'Recruteur (en attente)',
  recruiter_rejected: 'Recruteur (refusé)',
}

function RoleBadge({ role }) {
  const tone = role === 'admin' ? 'brand' : role === 'recruiter' ? 'info' : 'neutral'
  return <Badge tone={tone}>{ROLE_LABELS[role] || role}</Badge>
}

export default function AdminAccounts() {
  const toast = useToast()
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedAccount, setSelectedAccount] = useState(null)
  const [updating, setUpdating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setAccounts(await api.listAdminAccounts())
    } catch (loadError) {
      setError(loadError.message || 'Impossible de charger les comptes.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filteredAccounts = useMemo(
    () =>
      accounts.filter((account) => {
        if (roleFilter && account.role !== roleFilter) return false
        if (statusFilter === 'active' && !account.is_active) return false
        if (statusFilter === 'suspended' && account.is_active) return false
        return true
      }),
    [accounts, roleFilter, statusFilter],
  )

  const updateStatus = async () => {
    if (!selectedAccount) return
    setUpdating(true)
    try {
      const updated = await api.updateAdminAccountStatus(
        selectedAccount.id,
        !selectedAccount.is_active,
      )
      setAccounts((current) =>
        current.map((account) => (account.id === updated.id ? updated : account)),
      )
      setSelectedAccount(null)
      toast.success(
        updated.is_active ? 'Le compte a été réactivé.' : 'Le compte a été suspendu.',
      )
    } catch (updateError) {
      toast.error(updateError.message || 'La mise à jour du compte a échoué.')
    } finally {
      setUpdating(false)
    }
  }

  const columns = [
    {
      key: 'full_name',
      header: 'Compte',
      sortable: true,
      sortValue: (account) => account.full_name || account.email || '',
      render: (account) => (
        <div className="min-w-40">
          <p className="font-medium text-ink-900">{account.full_name || 'Nom non renseigné'}</p>
          <p className="mt-0.5 text-xs text-ink-500">{account.email || 'E-mail indisponible'}</p>
        </div>
      ),
    },
    {
      key: 'company_name',
      header: 'Organisation',
      sortable: true,
      render: (account) => account.company_name || '—',
    },
    {
      key: 'role',
      header: 'Rôle',
      sortable: true,
      render: (account) => <RoleBadge role={account.role} />,
    },
    {
      key: 'is_active',
      header: 'État',
      sortable: true,
      sortValue: (account) => Number(account.is_active),
      render: (account) => (
        <Badge tone={account.is_active ? 'success' : 'danger'}>
          {account.is_active ? 'Actif' : 'Suspendu'}
        </Badge>
      ),
    },
    {
      key: 'created_at',
      header: 'Créé le',
      sortable: true,
      render: (account) => formatDate(account.created_at),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (account) =>
        account.role === 'admin' ? (
          <span className="text-xs text-ink-400">Protégé</span>
        ) : (
          <Button
            variant={account.is_active ? 'outline' : 'soft'}
            size="sm"
            icon={account.is_active ? Ban : CheckCircle2}
            onClick={() => setSelectedAccount(account)}
            aria-label={account.is_active ? `Suspendre ${account.email}` : `Réactiver ${account.email}`}
          >
            {account.is_active ? 'Suspendre' : 'Réactiver'}
          </Button>
        ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Gestion des comptes"
        description="Consultez les rôles et l’état des comptes. La suspension est réversible; les comptes administrateurs sont protégés."
        actions={
          <Button variant="outline" onClick={load} loading={loading}>
            Actualiser
          </Button>
        }
      />
      {error ? <Alert tone="danger" title="Comptes indisponibles">{error}</Alert> : null}

      <DataTable
        columns={columns}
        data={filteredAccounts}
        loading={loading}
        error={null}
        onRetry={load}
        searchKeys={['full_name', 'email', 'company_name', 'industry', 'role']}
        searchPlaceholder="Nom, e-mail ou organisation"
        emptyTitle="Aucun compte trouvé"
        emptyDescription="Aucun compte ne correspond aux filtres sélectionnés."
        filters={
          <>
            <select
              className="h-9 rounded-lg border border-ink-200 bg-white px-3 text-xs text-ink-700"
              aria-label="Filtrer par rôle"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">Tous les rôles</option>
              {Object.entries(ROLE_LABELS).map(([role, label]) => (
                <option key={role} value={role}>{label}</option>
              ))}
            </select>
            <select
              className="h-9 rounded-lg border border-ink-200 bg-white px-3 text-xs text-ink-700"
              aria-label="Filtrer par état"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Tous les états</option>
              <option value="active">Actifs</option>
              <option value="suspended">Suspendus</option>
            </select>
          </>
        }
        activeFilterCount={Number(Boolean(roleFilter)) + Number(Boolean(statusFilter))}
        onClearFilters={() => {
          setRoleFilter('')
          setStatusFilter('')
        }}
      />

      <ConfirmationDialog
        open={Boolean(selectedAccount)}
        onClose={() => setSelectedAccount(null)}
        onConfirm={updateStatus}
        loading={updating}
        danger={selectedAccount?.is_active}
        title={selectedAccount?.is_active ? 'Suspendre ce compte ?' : 'Réactiver ce compte ?'}
        confirmLabel={selectedAccount?.is_active ? 'Suspendre' : 'Réactiver'}
        description={
          selectedAccount?.is_active
            ? `Le compte ${selectedAccount.email || selectedAccount.id} ne pourra plus accéder à l’application. Vous pourrez le réactiver ultérieurement.`
            : `Le compte ${selectedAccount?.email || selectedAccount?.id} pourra de nouveau accéder à l’application.`
        }
      />
    </div>
  )
}
