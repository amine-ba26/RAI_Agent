import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../services/supabase'

const AuthContext = createContext(null)
const REFRESH_INTERVAL_MS = 30 * 60 * 1000
const IDLE_TIMEOUT_MS = 10 * 60 * 1000
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll']

export function getUserRole(user) {
  const appMetadata = user?.app_metadata || {}
  if (appMetadata.role === 'admin') return 'admin'
  if (appMetadata.role === 'recruiter') return 'recruiter'
  if (appMetadata.recruiter_request_status === 'rejected') return 'recruiter_rejected'
  if (user?.user_metadata?.requested_role === 'recruiter') return 'recruiter_pending'
  return 'candidate'
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return undefined
    }

    let active = true
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession)
        setAuthError('')
        setLoading(false)
      }
    })

    supabase.auth
      .getSession()
      .then(({ data: sessionData }) => {
        if (active) {
          setSession(sessionData.session)
          setLoading(false)
        }
      })
      .catch((error) => {
        if (active) {
          setSession(null)
          setAuthError(error.message || 'Impossible de restaurer la session Supabase.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !session?.user) return undefined

    let idleTimer
    let refreshing = false
    const signOutLocally = async () => {
      try {
        const { error } = await supabase.auth.signOut({ scope: 'local' })
        if (error) setAuthError(error.message || 'La déconnexion locale a échoué.')
      } catch (error) {
        setAuthError(error.message || 'La déconnexion locale a échoué.')
      }
    }
    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(signOutLocally, IDLE_TIMEOUT_MS)
    }
    const refreshSession = async () => {
      if (refreshing) return
      refreshing = true
      try {
        const { error } = await supabase.auth.refreshSession()
        if (error) {
          await signOutLocally()
          setAuthError(error.message || 'Le renouvellement de la session a échoué.')
        }
      } catch (error) {
        await signOutLocally()
        setAuthError(error.message || 'Le renouvellement de la session a échoué.')
      } finally {
        refreshing = false
      }
    }

    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, resetIdleTimer, { passive: true }),
    )
    resetIdleTimer()
    const refreshTimer = window.setInterval(refreshSession, REFRESH_INTERVAL_MS)

    return () => {
      window.clearTimeout(idleTimer)
      window.clearInterval(refreshTimer)
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, resetIdleTimer))
    }
  }, [session?.user?.id])

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      role: getUserRole(session?.user),
      loading,
      authError,
      signIn: (email, password) =>
        supabase
          ? supabase.auth.signInWithPassword({ email, password })
          : Promise.resolve({ error: new Error('Configurez Supabase dans le fichier frontend/.env.') }),
      signUpCandidate: (email, password, displayName) =>
        supabase
          ? supabase.auth.signUp({
              email,
              password,
              options: {
                data: { display_name: displayName, requested_role: 'candidate' },
                emailRedirectTo: window.location.origin,
              },
            })
          : Promise.resolve({ error: new Error('Configurez Supabase dans le fichier frontend/.env.') }),
      signUpRecruiter: (email, password, details) =>
        supabase
          ? supabase.auth.signUp({
              email,
              password,
              options: {
                data: {
                  requested_role: 'recruiter',
                  display_name: details.fullName,
                  phone: details.phone,
                  company_name: details.companyName,
                  industry: details.industry,
                  company_website: details.companyWebsite,
                },
                emailRedirectTo: window.location.origin,
              },
            })
          : Promise.resolve({ error: new Error('Configurez Supabase dans le fichier frontend/.env.') }),
      resendSignupConfirmation: (email) =>
        supabase
          ? supabase.auth.resend({
              type: 'signup',
              email,
              options: { emailRedirectTo: window.location.origin },
            })
          : Promise.resolve({ error: new Error('Configurez Supabase dans le fichier frontend/.env.') }),
      signOut: () => (supabase ? supabase.auth.signOut() : Promise.resolve({ error: null })),
    }),
    [authError, loading, session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return value
}
