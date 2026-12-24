import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../auth/ThemeContext'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="focus-ring flex h-9 w-9 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100"
      aria-label={`Activer le thème ${isDark ? 'clair' : 'sombre'}`}
      title={`Thème ${isDark ? 'clair' : 'sombre'}`}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  )
}
