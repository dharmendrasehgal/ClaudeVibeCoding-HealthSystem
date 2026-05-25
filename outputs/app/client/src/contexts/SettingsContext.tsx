import React, { createContext, useContext, useEffect, useState } from 'react'
import type { Settings } from '../types'

interface SettingsContextValue {
  clinicName: string
  loading: boolean
}

const SettingsContext = createContext<SettingsContextValue>({
  clinicName: 'Professional Healthcare System',
  loading: true,
})

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [clinicName, setClinicName] = useState('Professional Healthcare System')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((data: Settings) => {
        setClinicName(data.clinic_name || 'Professional Healthcare System')
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <SettingsContext.Provider value={{ clinicName, loading }}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings() {
  return useContext(SettingsContext)
}
