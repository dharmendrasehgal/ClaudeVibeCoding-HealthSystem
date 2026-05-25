import React, { useState, useEffect, useRef, useCallback } from 'react'

interface LLMSuggestInputProps {
  field: string
  context: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  label?: string
  className?: string
  multiline?: boolean
  rows?: number
}

export default function LLMSuggestInput({
  field,
  context,
  value,
  onChange,
  placeholder,
  label,
  className = '',
  multiline = false,
  rows = 3,
}: LLMSuggestInputProps) {
  const [suggestion, setSuggestion] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const esRef = useRef<EventSource | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const closeSSE = useCallback(() => {
    if (esRef.current) {
      esRef.current.close()
      esRef.current = null
    }
    setStreaming(false)
  }, [])

  const fetchSuggestion = useCallback(
    (val: string) => {
      if (!val.trim()) {
        setSuggestion('')
        setShowDropdown(false)
        setUnavailable(false)
        return
      }

      closeSSE()
      setSuggestion('')
      setUnavailable(false)

      try {
        const params = new URLSearchParams({ field, context, value: val })
        const url = `/api/llm/suggest?${params.toString()}`
        const es = new EventSource(url)
        esRef.current = es
        setStreaming(true)

        let accumulated = ''
        let gotData = false

        es.onmessage = (event) => {
          const raw = event.data as string

          if (raw === '__UNAVAILABLE__') {
            setUnavailable(true)
            setStreaming(false)
            setShowDropdown(false)
            es.close()
            esRef.current = null
            return
          }

          gotData = true
          accumulated += raw
          setSuggestion(accumulated)
          if (accumulated.trim()) setShowDropdown(true)
        }

        // onerror fires on clean connection close (res.end()) and on actual errors
        es.onerror = () => {
          setStreaming(false)
          es.close()
          esRef.current = null
          if (accumulated.trim()) {
            setShowDropdown(true)
          } else if (!gotData) {
            // Stream closed with zero data and no __UNAVAILABLE__ — treat as unavailable
            setUnavailable(true)
          }
        }
      } catch {
        closeSSE()
      }
    },
    [field, context, closeSSE]
  )

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      fetchSuggestion(value)
    }, 400)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [value, fetchSuggestion])

  useEffect(() => {
    return () => {
      closeSSE()
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [closeSSE])

  const handleAccept = () => {
    onChange(suggestion)
    setShowDropdown(false)
    closeSSE()
  }

  const handleBlur = (e: React.FocusEvent) => {
    if (containerRef.current && !containerRef.current.contains(e.relatedTarget as Node)) {
      setShowDropdown(false)
      closeSSE()
    }
  }

  const inputClasses = `w-full px-3 py-2 rounded-lg border text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${className}`.trim()
  const inputStyle = {
    background: 'var(--card-bg)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  }

  return (
    <div ref={containerRef} className="relative" onBlur={handleBlur}>
      {label && (
        <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
          {label}
          {unavailable && (
            <span className="ml-2 text-xs font-normal px-1.5 py-0.5 rounded" style={{ background: '#f3f4f6', color: '#9ca3af' }}>
              AI unavailable
            </span>
          )}
        </label>
      )}

      <div className="relative">
        {multiline ? (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            rows={rows}
            className={`${inputClasses} resize-none`}
            style={inputStyle}
          />
        ) : (
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={inputClasses}
            style={inputStyle}
          />
        )}

        {streaming && (
          <div className="absolute right-3 top-2.5">
            <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!streaming && unavailable && !label && (
          <div className="absolute right-3 top-2.5">
            <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: '#f3f4f6', color: '#9ca3af' }}>
              AI unavailable
            </span>
          </div>
        )}
      </div>

      {showDropdown && suggestion && (
        <div
          className="absolute z-20 left-0 right-0 mt-1 rounded-lg border shadow-lg overflow-hidden"
          style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
        >
          <div
            className="px-3 py-1.5 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
          >
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              AI Suggestion
            </span>
            <button
              onMouseDown={(e) => { e.preventDefault(); setShowDropdown(false); closeSSE() }}
              className="text-xs hover:underline focus:outline-none"
              style={{ color: 'var(--text-secondary)' }}
            >
              Dismiss
            </button>
          </div>
          <button
            onMouseDown={(e) => { e.preventDefault(); handleAccept() }}
            className="w-full text-left px-3 py-2.5 text-sm hover:bg-blue-50 focus:bg-blue-50 focus:outline-none transition-colors"
            style={{ color: 'var(--text-primary)' }}
            tabIndex={0}
          >
            {suggestion}
          </button>
        </div>
      )}
    </div>
  )
}
