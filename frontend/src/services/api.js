import { supabase } from './supabase'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status = 0, code = 'ERREUR', violations = [], details = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.violations = violations || []
    this.details = details
  }
}

function parseError(payload, status) {
  const detail = payload?.detail
  if (typeof detail === 'string') {
    return new ApiError(detail, status)
  }
  if (detail && typeof detail === 'object') {
    return new ApiError(
      detail.message || 'Une erreur est survenue.',
      status,
      detail.code || 'ERREUR',
      detail.violations || [],
      detail.errors || null,
    )
  }
  return new ApiError('Une erreur inattendue est survenue.', status)
}

async function request(path, options = {}) {
  let response
  const headers = new Headers(options.headers || {})
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (supabase) {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw new ApiError('Votre session ne peut pas être vérifiée. Reconnectez-vous.', 401, 'SESSION_INVALIDE')
    if (data.session?.access_token) {
      headers.set('Authorization', `Bearer ${data.session.access_token}`)
    }
  }
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(
      "Impossible de joindre le service. Vérifiez votre connexion puis réessayez.",
      0,
      'BACKEND_INJOIGNABLE',
    )
  }

  if (response.status === 204) return null

  const payload = await response.json().catch(() => null)
  if (!response.ok) throw parseError(payload, response.status)
  return payload
}

function query(params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, value)
    }
  })
  const value = search.toString()
  return value ? `?${value}` : ''
}

export const api = {
  health: () => request('/health'),
  dashboard: () => request('/dashboard'),

  listJobs: (params) => request(`/jobs${query(params)}`),
  getJob: (id) => request(`/jobs/${id}`),
  createJob: (payload) =>
    request('/jobs', { method: 'POST', body: JSON.stringify(payload) }),
  updateJob: (id, payload) =>
    request(`/jobs/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteJob: (id) => request(`/jobs/${id}`, { method: 'DELETE' }),
  suggestCriteria: (payload) =>
    request('/jobs/suggest-criteria', { method: 'POST', body: JSON.stringify(payload) }),

  listCandidates: (params) => request(`/candidates${query(params)}`),
  listCandidateJobs: () => request('/candidate/jobs'),
  listMyApplications: () => request('/candidate/applications'),
  updateCandidateStatus: (id, status) =>
    request(`/candidates/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  listJobCandidates: (jobId) => request(`/jobs/${jobId}/candidates`),
  createCandidate: (jobId, payload) =>
    request(`/jobs/${jobId}/candidates`, { method: 'POST', body: JSON.stringify(payload) }),
  getCandidate: (id) => request(`/candidates/${id}`),
  deleteCandidate: (id) => request(`/candidates/${id}`, { method: 'DELETE' }),
  analyzeCandidate: (id) => request(`/candidates/${id}/analyze`, { method: 'POST' }),

  listDocuments: (candidateId) => request(`/candidates/${candidateId}/documents`),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),
  reprocessDocument: (id) => request(`/documents/${id}/reprocess`, { method: 'POST' }),

  chat: (payload) =>
    request('/assistant/chat', { method: 'POST', body: JSON.stringify(payload) }),
  listConversations: (candidateId) =>
    request(`/assistant/conversations${query({ candidate_id: candidateId })}`),
}

export function uploadDocument(candidateId, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const startUpload = async () => {
      try {
        if (supabase) {
          const { data, error } = await supabase.auth.getSession()
          if (error) throw error
          if (data.session?.access_token) {
            xhr.setRequestHeader('Authorization', `Bearer ${data.session.access_token}`)
          }
        }
        xhr.send(form)
      } catch {
        reject(new ApiError('Votre session a expiré. Reconnectez-vous avant de réessayer.', 401, 'SESSION_INVALIDE'))
      }
    }
    xhr.open('POST', `${API_URL}/candidates/${candidateId}/documents`)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = () => {
      let payload = null
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        payload = null
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload)
      } else {
        reject(parseError(payload, xhr.status))
      }
    }
    xhr.onerror = () =>
      reject(
        new ApiError(
          "L'envoi du fichier a échoué. Vérifiez votre connexion puis réessayez.",
          0,
          'ENVOI_ECHOUE',
        ),
      )
    const form = new FormData()
    form.append('file', file)
    startUpload()
  })
}

export { API_URL }
