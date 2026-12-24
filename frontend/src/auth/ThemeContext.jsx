import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const ThemeContext = createContext(null)

function getStoredTheme() {
  try {
    const stored = window.localStorage.getItem('rai-theme')
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

function getSystemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(getStoredTheme)
  const resolvedTheme = preference === 'system' ? getSystemTheme() : preference

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')
    document.documentElement.style.colorScheme = resolvedTheme
    try {
      if (preference === 'system') window.localStorage.removeItem('rai-theme')
      else window.localStorage.setItem('rai-theme', preference)
    } catch {
      // Theme still applies for this session when persistent storage is unavailable.
    }
  }, [preference, resolvedTheme])

  useEffect(() => {
    if (preference !== 'system' || !window.matchMedia) return undefined
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => {
      document.documentElement.classList.toggle('dark', media.matches)
      document.documentElement.style.colorScheme = media.matches ? 'dark' : 'light'
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [preference])

  const value = useMemo(
    () => ({
      theme: resolvedTheme,
      preference,
      setTheme: setPreference,
      toggleTheme: () => setPreference(resolvedTheme === 'dark' ? 'light' : 'dark'),
    }),
    [preference, resolvedTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme doit être utilisé dans ThemeProvider.')
  return value
}
