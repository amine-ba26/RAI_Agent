import { useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { useToast } from '../ui/Toast'
import { uploadDocument } from '../../services/api'
import { cn } from '../../utils/cn'

const MAX_SIZE_BYTES = 10 * 1024 * 1024
const ACCEPTED_EXTENSIONS = ['.pdf', '.docx']

function createId(file) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function validateFile(file) {
  const name = (file.name || '').toLowerCase()
  const extension = name.slice(name.lastIndexOf('.'))
  if (!ACCEPTED_EXTENSIONS.includes(extension)) {
    return `${file.name} : format non pris en charge. Seuls les PDF et DOCX sont acceptés.`
  }
  if (file.size === 0) {
    return `${file.name} : le fichier est vide.`
  }
  if (file.size > MAX_SIZE_BYTES) {
    return `${file.name} : le fichier dépasse la taille maximale de 10 Mo.`
  }
  return null
}

export default function DocumentUploader({ candidateId, onUploaded, disabled = false }) {
  const toast = useToast()
  const inputRef = useRef(null)
  const [items, setItems] = useState([])
  const [dragging, setDragging] = useState(false)
  const [uploadingAll, setUploadingAll] = useState(false)

  const updateItem = (id, patch) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const addFiles = (fileList) => {
    const errors = []
    const accepted = []
    Array.from(fileList).forEach((file) => {
      const error = validateFile(file)
      if (error) {
        errors.push(error)
        return
      }
      accepted.push({
        id: createId(file),
        file,
        status: 'ready',
        progress: 0,
        error: null,
        document: null,
      })
    })

    if (errors.length) {
      toast.error(errors.join(' '))
    }

    if (accepted.length) {
      setItems((current) => {
        const existing = new Set(
          current.map((item) => `${item.file.name}-${item.file.size}-${item.file.lastModified}`),
        )
        const filtered = accepted.filter(
          (item) => !existing.has(`${item.file.name}-${item.file.size}-${item.file.lastModified}`),
        )
        return [...current, ...filtered]
      })
    }
  }

  const uploadItem = async (item) => {
    if (!candidateId) return
    updateItem(item.id, { status: 'uploading', progress: 0, error: null })
    try {
      const document = await uploadDocument(candidateId, item.file, (progress) => {
        updateItem(item.id, { progress })
      })
      const processed = document.processing_status === 'traite'
      updateItem(item.id, {
        status: processed ? 'done' : 'failed',
        progress: 100,
        document,
        error: processed
          ? null
          : document.processing_message ||
            "Le fichier a été reçu mais son traitement a échoué. Vous pouvez relancer le traitement.",
      })
      if (processed) {
        toast.success(`${item.file.name} a été importé et traité.`)
      } else {
        toast.error(
          `${item.file.name} a été reçu, mais son traitement a échoué. Consultez le message du document.`,
        )
      }
      onUploaded?.(document)
    } catch (error) {
      updateItem(item.id, {
        status: 'error',
        progress: 0,
        error: error.message || "L'envoi du fichier a échoué.",
      })
      toast.error(error.message || "L'envoi du fichier a échoué.")
    }
  }

  const uploadPending = async () => {
    const snapshot = items.filter((item) => item.status === 'ready' || item.status === 'error')
    if (!snapshot.length) return
    setUploadingAll(true)
    for (const item of snapshot) {
      await uploadItem(item)
    }
    setUploadingAll(false)
  }

  const removeItem = (id) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }

  const pendingCount = items.filter(
    (item) => item.status === 'ready' || item.status === 'error',
  ).length

  const isBusy = uploadingAll || items.some((item) => item.status === 'uploading')

  return (
    <div className="space-y-4">
      <div
        onDragEnter={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          if (disabled) return
          addFiles(event.dataTransfer.files)
        }}
        className={cn(
          'rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors',
          dragging ? 'border-brand-500 bg-brand-50/70' : 'border-ink-200 bg-ink-50/40',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-ink-200 bg-white text-brand-600 shadow-sm">
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-semibold text-ink-800">
          Glissez-déposez vos CV ici
        </p>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">
          PDF ou DOCX · 10 Mo maximum par fichier · import multiple
        </p>
        <div className="mt-4">
          <Button
            variant="outline"
            size="sm"
            icon={UploadCloud}
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
          >
            Parcourir les fichiers
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          multiple
          className="hidden"
          onChange={(event) => {
            addFiles(event.target.files)
            event.target.value = ''
          }}
        />
      </div>

      {items.length ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-600">
              {items.length} fichier(s) sélectionné(s)
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                onClick={() => setItems([])}
                disabled={isBusy}
              >
                Vider la liste
              </Button>
              <Button
                size="sm"
                icon={UploadCloud}
                onClick={uploadPending}
                loading={uploadingAll}
                disabled={disabled || pendingCount === 0}
              >
                Téléverser {pendingCount ? `(${pendingCount})` : ''}
              </Button>
            </div>
          </div>

          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-ink-200 bg-white px-4 py-3"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ink-100 bg-ink-50 text-ink-500">
                    {item.status === 'done' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : item.status === 'failed' || item.status === 'error' ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    ) : item.status === 'uploading' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 flex-1 truncate text-xs font-medium text-ink-800">
                        {item.file.name}
                      </p>
                      <Badge
                        tone={
                          item.status === 'done'
                            ? 'success'
                            : item.status === 'failed'
                              ? 'warning'
                              : item.status === 'error'
                                ? 'danger'
                                : item.status === 'uploading'
                                  ? 'info'
                                  : 'neutral'
                        }
                      >
                        {item.status === 'done'
                          ? 'Importé'
                          : item.status === 'failed'
                            ? 'Traitement en échec'
                            : item.status === 'error'
                              ? 'Envoi échoué'
                              : item.status === 'uploading'
                                ? 'Envoi…'
                                : 'Prêt'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[10px] text-ink-400">
                      {(item.file.size / 1024).toFixed(0)} Ko ·{' '}
                      {item.file.name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'DOCX'}
                    </p>
                    {item.status === 'uploading' ? (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
                        <div
                          className="h-full rounded-full bg-brand-500 transition-[width]"
                          style={{ width: `${Math.max(4, item.progress)}%` }}
                        />
                      </div>
                    ) : null}
                    {item.error ? (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-rose-600">{item.error}</p>
                    ) : null}
                    {item.document?.processing_status === 'echec' ? (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-amber-700">
                        Le fichier est conservé. Utilisez « Relancer » dans la liste des documents
                        pour réessayer le traitement.
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.status === 'error' ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Réessayer l'envoi"
                        aria-label="Réessayer l'envoi"
                        onClick={() => uploadItem(item)}
                        disabled={isBusy}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Retirer de la liste"
                      aria-label="Retirer de la liste"
                      onClick={() => removeItem(item.id)}
                      disabled={item.status === 'uploading'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
