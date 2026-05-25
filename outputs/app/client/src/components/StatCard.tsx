import React from 'react'

interface StatCardProps {
  label: string
  value: number | string
  icon?: React.ReactNode
  accentColor?: string
}

export default function StatCard({ label, value, icon, accentColor = 'var(--accent)' }: StatCardProps) {
  return (
    <div
      className="rounded-xl border p-5 flex items-start gap-4 shadow-sm"
      style={{
        background: 'var(--card-bg)',
        borderColor: 'var(--border)',
      }}
    >
      {icon && (
        <div
          className="flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center text-white"
          style={{ background: accentColor }}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <p
          className="text-3xl font-bold leading-none mb-1"
          style={{ color: 'var(--text-primary)' }}
        >
          {value}
        </p>
        <p
          className="text-sm font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          {label}
        </p>
      </div>
    </div>
  )
}
