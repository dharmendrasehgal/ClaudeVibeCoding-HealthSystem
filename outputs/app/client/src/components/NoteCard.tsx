import React from 'react'
import type { Note } from '../types'

interface NoteCardProps {
  note: Note
  showType?: boolean
}

const TYPE_BADGE: Record<Note['type'], { label: string; classes: string }> = {
  DOCTOR_NOTE: {
    label: 'Doctor Note',
    classes: 'bg-blue-100 text-blue-800',
  },
  ASSISTANT_REPLY: {
    label: 'Assistant Reply',
    classes: 'bg-gray-100 text-gray-700',
  },
  QUESTION: {
    label: 'Question',
    classes: 'bg-orange-100 text-orange-800',
  },
  DOCTOR_REPLY: {
    label: 'Doctor Reply',
    classes: 'bg-teal-100 text-teal-800',
  },
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function NoteCard({ note, showType = true }: NoteCardProps) {
  const badge = TYPE_BADGE[note.type] ?? TYPE_BADGE.DOCTOR_NOTE
  const authorDisplay = note.authorEmail ?? note.author?.email ?? 'Unknown'
  const isReply = !!note.parentId

  return (
    <article
      className={`rounded-xl border p-4 shadow-sm ${isReply ? 'ml-6 border-l-4' : ''}`}
      style={{
        background: 'var(--card-bg)',
        borderColor: isReply ? '#14b8a6' : 'var(--border)',
      }}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          {showType && (
            <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${badge.classes}`}>
              {badge.label}
            </span>
          )}
          <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            {authorDisplay}
          </span>
        </div>
        <time
          className="text-xs flex-shrink-0"
          style={{ color: 'var(--text-secondary)' }}
          dateTime={note.createdAt}
        >
          {formatDate(note.createdAt)}
        </time>
      </div>
      <p
        className="text-sm leading-relaxed whitespace-pre-wrap"
        style={{ color: 'var(--text-primary)' }}
      >
        {note.content}
      </p>
    </article>
  )
}
