import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from './AuthContext'
import api from '../api/axios'

interface ThemeContextValue {
  theme: string
  setTheme: (t: string) => void
  availableThemes: string[]
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

const AVAILABLE_THEMES = ['light', 'dark', 'blue', 'green', 'amber']
const STORAGE_KEY = 'health-theme'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()

  const resolveInitialTheme = (): string => {
    if (user?.themePreference && AVAILABLE_THEMES.includes(user.themePreference)) {
      return user.themePreference
    }
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && AVAILABLE_THEMES.includes(stored)) return stored
    return 'light'
  }

  const [theme, setThemeState] = useState<string>(resolveInitialTheme)

  // Sync data-theme attribute on mount and whenever theme changes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  // Re-sync when user changes (after login)
  useEffect(() => {
    if (user?.themePreference && AVAILABLE_THEMES.includes(user.themePreference)) {
      setThemeState(user.themePreference)
    }
  }, [user])

  const setTheme = useCallback(
    async (t: string) => {
      if (!AVAILABLE_THEMES.includes(t)) return
      setThemeState(t)
      document.documentElement.setAttribute('data-theme', t)
      localStorage.setItem(STORAGE_KEY, t)

      // Sync to server for admin role
      if (user?.role === 'ADMIN') {
        try {
          await api.patch('/api/admin/theme', { theme: t })
        } catch {
          // silently ignore server sync errors
        }
      }
    },
    [user]
  )

  return (
    <ThemeContext.Provider value={{ theme, setTheme, availableThemes: AVAILABLE_THEMES }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
