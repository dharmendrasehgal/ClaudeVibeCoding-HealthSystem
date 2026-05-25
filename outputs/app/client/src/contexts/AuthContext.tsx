import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import type { User } from '../types'

interface AuthContextValue {
  user: User | null
  accessToken: string | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  updateProfile: (patch: Partial<User>) => void
  isAuthenticated: boolean
  initializing: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function decodeToken(token: string): User | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const payload = parts[1]
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4)
    const decoded = JSON.parse(atob(padded))
    return {
      id: decoded.userId ?? decoded.id ?? decoded.sub ?? '',
      email: decoded.email ?? '',
      role: decoded.role ?? 'PATIENT',
      themePreference: decoded.themePreference ?? 'light',
      phone: decoded.phone ?? '',
    }
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [initializing, setInitializing] = useState(true)

  useEffect(() => {
    const storedToken = localStorage.getItem('accessToken')
    const storedUser = localStorage.getItem('user')

    if (storedToken) {
      setAccessToken(storedToken)
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser))
        } catch {
          const decoded = decodeToken(storedToken)
          if (decoded) setUser(decoded)
        }
      } else {
        const decoded = decodeToken(storedToken)
        if (decoded) setUser(decoded)
      }
    }
    setInitializing(false)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const response = await axios.post('/auth/login', { email, password })
    const { accessToken: at, refreshToken: rt, user: serverUser } = response.data

    localStorage.setItem('accessToken', at)
    if (rt) localStorage.setItem('refreshToken', rt)

    const resolvedUser: User = serverUser ?? decodeToken(at) ?? {
      id: '',
      email,
      role: 'PATIENT',
      themePreference: 'light',
      phone: '',
    }
    localStorage.setItem('user', JSON.stringify(resolvedUser))

    setAccessToken(at)
    setUser(resolvedUser)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    setAccessToken(null)
    setUser(null)
    window.location.href = '/login'
  }, [])

  const updateProfile = useCallback((patch: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev
      const updated = { ...prev, ...patch }
      localStorage.setItem('user', JSON.stringify(updated))
      return updated
    })
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        login,
        logout,
        updateProfile,
        isAuthenticated: !!accessToken && !!user,
        initializing,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
