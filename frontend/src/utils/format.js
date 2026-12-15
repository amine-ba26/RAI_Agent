export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function relativeDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const diff = Date.now() - date.getTime()
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return "à l'instant"
  if (minutes < 60) return `il y a ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `il y a ${hours} h`
  const days = Math.round(hours / 24)
  if (days < 30) return `il y a ${days} j`
  return formatDate(value)
}

export const JOB_STATUS = {
  ouverte: { label: 'Ouverte', tone: 'success' },
  en_pause: { label: 'En pause', tone: 'warning' },
  cloturee: { label: 'Clôturée', tone: 'neutral' },
}

export const DOCUMENT_STATUS = {
  en_attente: { label: 'En attente', tone: 'neutral' },
  en_traitement: { label: 'Traitement en cours', tone: 'info' },
  traite: { label: 'Traité', tone: 'success' },
  echec: { label: 'Échec du traitement', tone: 'danger' },
}

export const CANDIDATE_STATUS = {
  aucun_document: { label: 'Aucun document', tone: 'neutral' },
  en_attente: { label: 'En attente', tone: 'neutral' },
  en_traitement: { label: 'Traitement en cours', tone: 'info' },
  traite: { label: 'Documents traités', tone: 'success' },
  partiel: { label: 'Traitement partiel', tone: 'warning' },
  echec: { label: 'Échec du traitement', tone: 'danger' },
}

export const EVIDENCE_STATUS = {
  EVIDENCE_FOUND: {
    label: 'Preuve trouvée',
    tone: 'success',
    description: 'Une mention explicite a été retrouvée dans les documents.',
  },
  NOT_MENTIONED: {
    label: 'Non mentionné',
    tone: 'neutral',
    description:
      "Aucune mention explicite retrouvée. Cela ne signifie pas que la compétence est absente.",
  },
  UNCERTAIN: {
    label: 'Incertain',
    tone: 'warning',
    description: 'Un passage proche existe, mais la mention reste ambiguë et doit être vérifiée.',
  },
}

export function truncate(value, max = 120) {
  if (!value) return ''
  return value.length > max ? `${value.slice(0, max)}…` : value
}
