import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../services/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return undefined
    }

    let active = true
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession)
        setLoading(false)
      }
    })

    supabase.auth
      .getSession()
      .then(({ data: sessionData }) => {
        if (active) setSession(sessionData.session)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      role: session?.user?.app_metadata?.role === 'recruiter' ? 'recruiter' : 'candidate',
      loading,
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
                data: { display_name: displayName },
                emailRedirectTo: window.location.origin,
              },
            })
          : Promise.resolve({ error: new Error('Configurez Supabase dans le fichier frontend/.env.') }),
      signOut: () => (supabase ? supabase.auth.signOut() : Promise.resolve({ error: null })),
    }),
    [loading, session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return value
}
