import { Download, FileText, RefreshCw, Trash2 } from 'lucide-react'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import EmptyState from '../ui/EmptyState'
import { DOCUMENT_STATUS, formatDateTime } from '../../utils/format'

export default function DocumentList({
  documents = [],
  onDelete,
  onReprocess,
  onDownload,
  busyDocumentId = null,
  downloadingDocumentId = null,
}) {
  if (!documents.length) {
    return (
      <EmptyState
        icon={FileText}
        title="Aucun document associé"
        description="Aucun document n'est associé à cette candidature."
        className="py-10"
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-ink-200">
      <table className="w-full text-left">
        <thead className="bg-ink-50/70 text-[10px] uppercase tracking-wide text-ink-400">
          <tr>
            <th className="px-3 py-2.5 font-semibold">Document</th>
            <th className="px-3 py-2.5 font-semibold">Type</th>
            <th className="px-3 py-2.5 font-semibold">Pages</th>
            <th className="px-3 py-2.5 font-semibold">Ajouté le</th>
            <th className="px-3 py-2.5 font-semibold">Statut</th>
            <th className="px-3 py-2.5 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100 bg-white">
          {documents.map((document) => {
            const status = DOCUMENT_STATUS[document.processing_status] || DOCUMENT_STATUS.en_attente
            const busy = busyDocumentId === document.id
            const downloading = downloadingDocumentId === document.id
            return (
              <tr key={document.id} className="align-top">
                <td className="px-3 py-3">
                  <div className="flex min-w-0 items-start gap-2">
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
                    <div className="min-w-0">
                      <p className="max-w-[220px] break-all text-xs font-medium text-ink-800">
                        {document.filename}
                      </p>
                      {document.processing_message ? (
                        <p className="mt-1 max-w-[300px] text-[10px] leading-relaxed text-amber-700">
                          {document.processing_message}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <Badge tone="neutral">{document.document_type.toUpperCase()}</Badge>
                </td>
                <td className="px-3 py-3 text-xs text-ink-600">{document.number_of_pages || '—'}</td>
                <td className="whitespace-nowrap px-3 py-3 text-[11px] text-ink-500">
                  {formatDateTime(document.created_at)}
                </td>
                <td className="px-3 py-3">
                  <Badge tone={status.tone}>{status.label}</Badge>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDownload?.(document)}
                      loading={downloading}
                      disabled={Boolean(downloadingDocumentId)}
                      aria-label={`Télécharger ${document.filename}`}
                      title="Télécharger le document"
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={RefreshCw}
                      onClick={() => onReprocess?.(document)}
                      loading={busy && document.processing_status !== 'traite'}
                      disabled={Boolean(busyDocumentId)}
                    >
                      Relancer
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-rose-600 hover:bg-rose-50"
                      onClick={() => onDelete?.(document)}
                      disabled={Boolean(busyDocumentId)}
                      aria-label={`Supprimer ${document.filename}`}
                      title="Supprimer le document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
