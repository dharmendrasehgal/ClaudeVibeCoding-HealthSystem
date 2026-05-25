import React, { useState, useEffect } from 'react'
import Layout from '../../components/Layout'
import NoteCard from '../../components/NoteCard'
import { PageSpinner } from '../../components/Spinner'
import api from '../../api/axios'
import { useToast } from '../../contexts/ToastContext'
import { useAuth } from '../../contexts/AuthContext'
import type { Note } from '../../types'

type Tab = 'notes' | 'profile'

interface GroupedNotes {
  patientId: string
  patientEmail: string
  notes: Note[]
}

function groupByPatient(notes: Note[]): GroupedNotes[] {
  const map = new Map<string, { patientEmail: string; notes: Note[] }>()
  for (const note of notes) {
    const patientId = note.patientId ?? ''
    const existing = map.get(patientId) ?? { patientEmail: (note as any).patientEmail ?? '', notes: [] }
    map.set(patientId, { ...existing, notes: [...existing.notes, note] })
  }
  return Array.from(map.entries()).map(([patientId, { patientEmail, notes }]) => ({ patientId, patientEmail, notes }))
}

interface InlineReplyFormProps {
  noteId: string
  type: 'reply' | 'question'
  onSubmit: (noteId: string, content: string, type: 'reply' | 'question') => Promise<void>
  onCancel: () => void
}

function InlineReplyForm({ noteId, type, onSubmit, onCancel }: InlineReplyFormProps) {
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return
    setSubmitting(true)
    try {
      await onSubmit(noteId, content, type)
      setContent('')
    } finally {
      setSubmitting(false)
    }
  }

  const label = type === 'reply' ? 'Reply' : 'Ask Question'
  const placeholder = type === 'reply' ? 'Write your reply…' : 'Ask a question about this note…'

  return (
    <form onSubmit={handleSubmit} className="mt-3 pl-4 border-l-2" style={{ borderColor: 'var(--accent)' }}>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
        disabled={submitting}
        autoFocus
      />
      <div className="flex gap-2 mt-2">
        <button
          type="submit"
          disabled={submitting || !content.trim()}
          className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 flex items-center gap-1.5"
          style={type === 'reply' ? { background: 'var(--accent)' } : { background: '#d97706' }}
        >
          {submitting && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
          {submitting ? 'Submitting…' : label}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-1.5 rounded-lg text-xs font-medium border transition-colors focus:outline-none"
          style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

interface NoteItemProps {
  note: Note
  onReplySubmit: (noteId: string, content: string, type: 'reply' | 'question') => Promise<void>
}

function NoteItem({ note, onReplySubmit }: NoteItemProps) {
  const [activeForm, setActiveForm] = useState<'reply' | 'question' | null>(null)

  // Show reply/question buttons on DOCTOR_NOTE and DOCTOR_REPLY
  if (note.type !== 'DOCTOR_NOTE' && note.type !== 'DOCTOR_REPLY') {
    return <NoteCard note={note} showType />
  }

  return (
    <div>
      <NoteCard note={note} showType />
      {activeForm ? (
        <InlineReplyForm
          noteId={note.id}
          type={activeForm}
          onSubmit={async (id, content, type) => {
            await onReplySubmit(id, content, type)
            setActiveForm(null)
          }}
          onCancel={() => setActiveForm(null)}
        />
      ) : (
        <div className="flex gap-2 mt-2 pl-2">
          <button
            onClick={() => setActiveForm('reply')}
            className="px-3 py-1 text-xs font-medium rounded-lg border transition-colors hover:bg-gray-50 focus:outline-none"
            style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            Reply
          </button>
          <button
            onClick={() => setActiveForm('question')}
            className="px-3 py-1 text-xs font-medium rounded-lg border border-orange-300 text-orange-700 hover:bg-orange-50 transition-colors focus:outline-none"
          >
            Ask Question
          </button>
        </div>
      )}
    </div>
  )
}

export default function AssistantDashboard() {
  const { user, updateProfile } = useAuth()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<Tab>('notes')
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [phone, setPhone] = useState(user?.phone ?? '')
  const [savingPhone, setSavingPhone] = useState(false)

  const fetchNotes = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get<{ notes: Note[] }>('/api/assistant/notes')
      setNotes(res.data?.notes ?? [])
    } catch {
      setError('Failed to load notes. Please refresh.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotes()
  }, [])

  const handleNoteReply = async (noteId: string, content: string, type: 'reply' | 'question') => {
    try {
      const endpoint =
        type === 'reply'
          ? `/api/assistant/notes/${noteId}/reply`
          : `/api/assistant/notes/${noteId}/question`
      const res = await api.post<{ note: Note }>(endpoint, { content })
      const newNote = res.data?.note ?? (res.data as unknown as Note)
      setNotes((prev) => {
        const idx = prev.findIndex((n) => n.id === noteId)
        if (idx === -1) return [...prev, newNote]
        return [...prev.slice(0, idx + 1), newNote, ...prev.slice(idx + 1)]
      })
      showToast(type === 'reply' ? 'Reply posted.' : 'Question asked.', 'success')
    } catch {
      showToast('Failed to submit.', 'error')
    }
  }

  const grouped = groupByPatient(notes)
  const inputStyle = { background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPhone(true)
    try {
      await api.patch('/auth/me', { phone: phone.trim() })
      updateProfile({ phone: phone.trim() })
      showToast('Phone number updated.', 'success')
    } catch {
      showToast('Failed to update phone.', 'error')
    } finally {
      setSavingPhone(false)
    }
  }

  return (
    <Layout role="ASSISTANT">
      {/* Tabs */}
      <div className="flex items-center gap-1 mb-6" role="tablist">
        {([['notes', 'Notes Feed'], ['profile', 'My Profile']] as [Tab, string][]).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={activeTab === key} onClick={() => setActiveTab(key)}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors focus:outline-none"
            style={activeTab === key ? { background: 'var(--accent)', color: '#fff' } : { color: 'var(--text-secondary)', background: 'transparent' }}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'notes' && (
        <>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Notes Feed</h2>
            <button onClick={fetchNotes} disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors hover:bg-gray-50 focus:outline-none disabled:opacity-60"
              style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
            >
              <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>

          {loading ? <PageSpinner /> : error ? (
            <div className="text-sm text-red-600 py-4">{error}</div>
          ) : grouped.length === 0 ? (
            <div className="rounded-xl border p-10 text-center" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
              <svg className="w-10 h-10 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-sm">No notes yet.</p>
            </div>
          ) : (
            <div className="space-y-8 max-w-3xl">
              {grouped.map(({ patientId, patientEmail, notes: patientNotes }) => (
                <section key={patientId}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ background: 'var(--accent)' }}>
                      {(patientEmail || patientId)[0]?.toUpperCase() ?? 'P'}
                    </div>
                    <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
                      {patientEmail || `Patient ${patientId.slice(0, 8)}…`}
                    </h3>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
                      {patientNotes.length} {patientNotes.length === 1 ? 'note' : 'notes'}
                    </span>
                  </div>
                  <div className="space-y-3 pl-4 border-l-2" style={{ borderColor: 'var(--border)' }}>
                    {patientNotes.map((note) => (
                      <NoteItem key={note.id} note={note} onReplySubmit={handleNoteReply} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'profile' && (
        <div className="max-w-md">
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>My Profile</h2>
          <div className="rounded-xl border shadow-sm p-6" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
            <div className="mb-4">
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>Email</label>
              <div className="w-full px-3 py-2 rounded-lg border text-sm" style={{ ...inputStyle, opacity: 0.7 }}>{user?.email}</div>
            </div>
            <form onSubmit={handleSavePhone} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>Mobile Number</label>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000" autoComplete="tel"
                  className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  style={inputStyle}
                />
              </div>
              <button type="submit" disabled={savingPhone}
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60 flex items-center gap-2"
                style={{ background: 'var(--accent)' }}
              >
                {savingPhone && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {savingPhone ? 'Saving…' : 'Save Phone'}
              </button>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
