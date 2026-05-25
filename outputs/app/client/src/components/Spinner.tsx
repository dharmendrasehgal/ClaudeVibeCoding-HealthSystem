import React from 'react'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES = {
  sm: 'w-4 h-4 border-2',
  md: 'w-8 h-8 border-2',
  lg: 'w-12 h-12 border-4',
}

export default function Spinner({ size = 'md', className = '' }: SpinnerProps) {
  return (
    <div
      className={`rounded-full border-t-transparent animate-spin ${SIZE_CLASSES[size]} ${className}`}
      style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
      role="status"
      aria-label="Loading"
    />
  )
}

export function PageSpinner() {
  return (
    <div className="flex items-center justify-center min-h-64 w-full">
      <Spinner size="lg" />
    </div>
  )
}
