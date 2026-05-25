import React from 'react'
import { useTheme } from '../contexts/ThemeContext'

interface ThemeSelectorProps {
  compact?: boolean
}

const THEME_CONFIG: {
  key: string
  label: string
  color: string
  ring: string
}[] = [
  { key: 'light', label: 'Light', color: 'bg-white border border-gray-300', ring: 'ring-gray-400' },
  { key: 'dark', label: 'Dark', color: 'bg-gray-900', ring: 'ring-gray-500' },
  { key: 'blue', label: 'Blue', color: 'bg-blue-600', ring: 'ring-blue-400' },
  { key: 'green', label: 'Green', color: 'bg-green-600', ring: 'ring-green-400' },
  { key: 'amber', label: 'Amber', color: 'bg-amber-500', ring: 'ring-amber-400' },
]

export default function ThemeSelector({ compact = false }: ThemeSelectorProps) {
  const { theme, setTheme, availableThemes } = useTheme()

  if (compact) {
    return (
      <div className="flex items-center gap-2 flex-wrap" role="radiogroup" aria-label="Select theme">
        {THEME_CONFIG.filter((t) => availableThemes.includes(t.key)).map((t) => (
          <button
            key={t.key}
            onClick={() => setTheme(t.key)}
            className={`w-6 h-6 rounded-full transition-all focus:outline-none ${t.color} ${
              theme === t.key ? `ring-2 ring-offset-1 ${t.ring} ring-offset-transparent scale-110` : 'opacity-70 hover:opacity-100'
            }`}
            role="radio"
            aria-checked={theme === t.key}
            aria-label={t.label}
            title={t.label}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3 flex-wrap" role="radiogroup" aria-label="Select theme">
      {THEME_CONFIG.filter((t) => availableThemes.includes(t.key)).map((t) => (
        <button
          key={t.key}
          onClick={() => setTheme(t.key)}
          className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
            theme === t.key
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 hover:border-gray-400 bg-white'
          }`}
          role="radio"
          aria-checked={theme === t.key}
          aria-label={`${t.label} theme`}
        >
          <span
            className={`w-8 h-8 rounded-full ${t.color} ${
              theme === t.key ? `ring-2 ring-offset-1 ${t.ring}` : ''
            }`}
          />
          <span
            className={`text-xs font-medium ${
              theme === t.key ? 'text-blue-700' : 'text-gray-600'
            }`}
          >
            {t.label}
          </span>
        </button>
      ))}
    </div>
  )
}
