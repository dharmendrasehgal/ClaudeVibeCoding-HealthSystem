import React, { useState, useEffect } from 'react'
import Layout from '../../components/Layout'
import NoteCard from '../../components/NoteCard'
import LLMSuggestInput from '../../components/LLMSuggestInput'
import { PageSpinner } from '../../components/Spinner'
import api from '../../api/axios'
import { useToast } from '../../contexts/ToastContext'
import { useAuth } from '../../contexts/AuthContext'
import type { Note, Referral, PatientProfile, DoctorProfile } from '../../types'

type Tab = 'patients' | 'referrals' | 'profile'

interface PatientUser {
  id: string
  email: string
  patientProfile: PatientProfile | null
}

interface DoctorUser {
  id: string
  email: string
  doctorProfile: DoctorProfile | null
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-800',
    APPROVED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
    ACCEPTED: 'bg-green-100 text-green-800',
  }
  return (
    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${map[status] ?? 'bg-gray-100 text-gray-700'}`}>
      {status}
    </span>
  )
}

function ProfileField({ label, value }: { label: string; value?: string | number | string[] | null }) {
  if (value === null || value === undefined || value === '' || value === 0) return null
  const display = Array.isArray(value) ? value.join(', ') : String(value)
  if (!display) return null
  return (
    <div>
      <dt className="font-medium text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>{label}</dt>
      <dd className="mt-0.5 text-sm" style={{ color: 'var(--text-primary)' }}>{display}</dd>
    </div>
  )
}

function NoteWithReply({ note, onReply }: { note: Note; onReply: (noteId: string, content: string) => Promise<void> }) {
  const [showReply, setShowReply] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const [replying, setReplying] = useState(false)
  const canReply = note.type === 'QUESTION' || note.type === 'ASSISTANT_REPLY'

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!replyContent.trim()) return
    setReplying(true)
    try {
      await onReply(note.id, replyContent)
      setReplyContent('')
      setShowReply(false)
    } finally {
      setReplying(false)
    }
  }

  return (
    <div>
      <NoteCard note={note} showType />
      {canReply && (
        <div className="ml-6 mt-1">
          {!showReply ? (
            <button
              onClick={() => setShowReply(true)}
              className="text-xs font-medium hover:underline focus:outline-none"
              style={{ color: 'var(--accent)' }}
            >
              Reply
            </button>
          ) : (
            <form onSubmit={handleReply} className="mt-2 space-y-2">
              <textarea
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                placeholder="Write your reply…"
                rows={3}
                className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={replying || !replyContent.trim()}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-60 flex items-center gap-1.5"
                  style={{ background: 'var(--accent)' }}
                >
                  {replying && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  {replying ? 'Sending…' : 'Send Reply'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowReply(false); setReplyContent('') }}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold border focus:outline-none"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}

function PatientDetail({ patient, onBack }: { patient: PatientUser; onBack: () => void }) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [notes, setNotes] = useState<Note[]>([])
  const [notesLoading, setNotesLoading] = useState(true)
  const [notesError, setNotesError] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [addingNote, setAddingNote] = useState(false)

  const [allDoctors, setAllDoctors] = useState<DoctorUser[]>([])
  const [referralDoctorId, setReferralDoctorId] = useState('')
  const [referralNotes, setReferralNotes] = useState('')
  const [referralLoading, setReferralLoading] = useState(false)
  const [showReferralForm, setShowReferralForm] = useState(false)

  const patientName = patient.patientProfile?.name || patient.email || 'Patient'
  const pp = patient.patientProfile

  useEffect(() => {
    api.get<{ notes: Note[] }>(`/api/doctor/patients/${patient.id}/notes`)
      .then((res) => setNotes(res.data?.notes ?? []))
      .catch(() => setNotesError('Failed to load notes.'))
      .finally(() => setNotesLoading(false))
  }, [patient.id])

  useEffect(() => {
    api.get<{ doctors: DoctorUser[] }>('/api/doctor/all')
      .then((res) => setAllDoctors(res.data?.doctors ?? []))
      .catch(() => {})
  }, [])

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteContent.trim()) return
    setAddingNote(true)
    try {
      const res = await api.post<{ note: Note }>(`/api/doctor/patients/${patient.id}/notes`, { content: noteContent })
      const newNote = { ...res.data.note, authorEmail: user?.email ?? '' }
      setNotes((prev) => [newNote, ...prev])
      setNoteContent('')
      showToast('Note added.', 'success')
    } catch {
      showToast('Failed to add note.', 'error')
    } finally {
      setAddingNote(false)
    }
  }

  const handleReply = async (noteId: string, content: string) => {
    try {
      const res = await api.post<{ note: Note }>(`/api/doctor/notes/${noteId}/reply`, { content })
      const newNote = { ...res.data.note, authorEmail: user?.email ?? '' }
      setNotes((prev) => [...prev, newNote])
      showToast('Reply sent.', 'success')
    } catch {
      showToast('Failed to send reply.', 'error')
    }
  }

  const handleReferral = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!referralDoctorId) { showToast('Select a doctor to refer to.', 'error'); return }
    setReferralLoading(true)
    try {
      await api.post('/api/doctor/referrals', { toDoctorId: referralDoctorId, patientId: patient.id, notes: referralNotes })
      showToast('Referral submitted.', 'success')
      setShowReferralForm(false)
      setReferralDoctorId('')
      setReferralNotes('')
    } catch {
      showToast('Failed to submit referral.', 'error')
    } finally {
      setReferralLoading(false)
    }
  }

  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-medium mb-6 hover:underline focus:outline-none" style={{ color: 'var(--accent)' }}>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        Back to Patients
      </button>

      <div className="grid grid-cols-3 gap-6">
        {/* Patient profile card */}
        <div className="col-span-1 space-y-4">
          <div className="rounded-xl border shadow-sm p-5" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-bold" style={{ background: 'var(--accent)' }}>
                {(patientName[0] ?? 'P').toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{patientName}</p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{patient.email}</p>
              </div>
            </div>

            {pp ? (
              <dl className="space-y-2 text-sm">
                <ProfileField label="Age" value={pp.age} />
                <ProfileField label="Gender" value={pp.gender} />
                <ProfileField label="Blood Type" value={pp.bloodType} />
                <ProfileField label="Height" value={pp.heightCm ? `${pp.heightCm} cm` : undefined} />
                <ProfileField label="Weight" value={pp.weightKg ? `${pp.weightKg} kg` : undefined} />
                <ProfileField label="Blood Pressure" value={pp.systolicBp && pp.diastolicBp ? `${pp.systolicBp}/${pp.diastolicBp} mmHg` : undefined} />
                <ProfileField label="Heart Rate" value={pp.heartRate ? `${pp.heartRate} bpm` : undefined} />
                <ProfileField label="Primary Complaint" value={pp.primaryComplaint} />
                <ProfileField label="Medical History" value={pp.medicalHistory} />
                <ProfileField label="Medications" value={pp.medications} />
                <ProfileField label="Allergies" value={pp.allergies} />
                <ProfileField label="Chronic Conditions" value={pp.chronicConditions} />
                <ProfileField label="Smoking" value={pp.smokingStatus} />
                <ProfileField label="Alcohol" value={pp.alcoholConsumption} />
                <ProfileField label="Emergency Contact" value={pp.emergencyContactName ? `${pp.emergencyContactName}${pp.emergencyContactPhone ? ` · ${pp.emergencyContactPhone}` : ''}` : undefined} />
                <ProfileField label="Insurance ID" value={pp.insuranceId} />
                <ProfileField label="Current Symptoms" value={pp.currentSymptoms} />
              </dl>
            ) : (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No profile information available.</p>
            )}

            <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <button
                onClick={() => setShowReferralForm(!showReferralForm)}
                className="w-full py-2 px-3 rounded-lg border text-sm font-medium transition-colors hover:bg-blue-50 focus:outline-none"
                style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
              >
                {showReferralForm ? 'Cancel Referral' : 'Refer to Doctor'}
              </button>
            </div>
          </div>

          {showReferralForm && (
            <div className="rounded-xl border shadow-sm p-4" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
              <h4 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Submit Referral</h4>
              <form onSubmit={handleReferral} className="space-y-3">
                <select
                  value={referralDoctorId} onChange={(e) => setReferralDoctorId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="">Select doctor…</option>
                  {allDoctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.doctorProfile?.name || d.email}{d.doctorProfile?.specialization ? ` — ${d.doctorProfile.specialization}` : ''}
                    </option>
                  ))}
                </select>
                <textarea
                  value={referralNotes} onChange={(e) => setReferralNotes(e.target.value)}
                  placeholder="Reason for referral…" rows={3}
                  className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
                <button type="submit" disabled={referralLoading} className="w-full py-2 rounded-lg text-sm font-semibold text-white focus:outline-none disabled:opacity-60 flex items-center justify-center gap-2" style={{ background: 'var(--accent)' }}>
                  {referralLoading && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  {referralLoading ? 'Submitting…' : 'Submit Referral'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Notes column */}
        <div className="col-span-2">
          <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Clinical Notes</h3>
          <div className="rounded-xl border shadow-sm p-4 mb-4" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
            <form onSubmit={handleAddNote} className="space-y-3">
              <LLMSuggestInput label="Add Note" field="doctor_note" context={`Patient: ${patientName}`} value={noteContent} onChange={setNoteContent} placeholder="Write clinical note…" multiline rows={4} />
              <div className="flex justify-end">
                <button type="submit" disabled={addingNote || !noteContent.trim()} className="px-5 py-2 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 flex items-center gap-2" style={{ background: 'var(--accent)' }}>
                  {addingNote && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  {addingNote ? 'Saving…' : 'Add Note'}
                </button>
              </div>
            </form>
          </div>

          {notesLoading ? <PageSpinner /> : notesError ? (
            <p className="text-sm text-red-600">{notesError}</p>
          ) : notes.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: 'var(--text-secondary)' }}>No notes yet.</p>
          ) : (
            <div className="space-y-3">
              {notes.map((note) => <NoteWithReply key={note.id} note={note} onReply={handleReply} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function DoctorDashboard() {
  const { user, updateProfile } = useAuth()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<Tab>('patients')
  const [selectedPatient, setSelectedPatient] = useState<PatientUser | null>(null)

  const [patients, setPatients] = useState<PatientUser[]>([])
  const [patientsLoading, setPatientsLoading] = useState(false)
  const [patientsError, setPatientsError] = useState('')

  const [sentReferrals, setSentReferrals] = useState<Referral[]>([])
  const [receivedReferrals, setReceivedReferrals] = useState<Referral[]>([])
  const [referralsLoading, setReferralsLoading] = useState(false)
  const [referralsError, setReferralsError] = useState('')

  const [phone, setPhone] = useState(user?.phone ?? '')
  const [savingPhone, setSavingPhone] = useState(false)

  useEffect(() => {
    if (activeTab !== 'patients') return
    setPatientsLoading(true)
    api.get<{ patients: PatientUser[] }>('/api/doctor/patients')
      .then((res) => setPatients(res.data?.patients ?? []))
      .catch(() => setPatientsError('Failed to load patients.'))
      .finally(() => setPatientsLoading(false))
  }, [activeTab])

  useEffect(() => {
    if (activeTab !== 'referrals') return
    setReferralsLoading(true)
    api.get<{ sent: Referral[]; received: Referral[] }>('/api/doctor/referrals')
      .then((res) => {
        setSentReferrals(res.data?.sent ?? [])
        setReceivedReferrals(res.data?.received ?? [])
      })
      .catch(() => setReferralsError('Failed to load referrals.'))
      .finally(() => setReferralsLoading(false))
  }, [activeTab])

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPhone(true)
    try {
      await api.patch('/auth/me', { phone: phone.trim() })
      updateProfile?.({ phone: phone.trim() })
      showToast('Phone number updated.', 'success')
    } catch {
      showToast('Failed to update phone.', 'error')
    } finally {
      setSavingPhone(false)
    }
  }

  const handleReferralAction = async (id: string, action: 'accept' | 'reject') => {
    try {
      await api.put(`/api/doctor/referrals/${id}/${action}`)
      setReceivedReferrals((prev) =>
        prev.map((r) => r.id === id ? { ...r, status: action === 'accept' ? 'ACCEPTED' : 'REJECTED' } : r)
      )
      showToast(`Referral ${action}ed.`, 'success')
    } catch {
      showToast(`Failed to ${action} referral.`, 'error')
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'patients', label: 'My Patients' },
    { key: 'referrals', label: 'Referrals' },
    { key: 'profile', label: 'My Profile' },
  ]

  const inputStyle = { background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }

  return (
    <Layout role="DOCTOR">
      {selectedPatient ? (
        <PatientDetail patient={selectedPatient} onBack={() => setSelectedPatient(null)} />
      ) : (
        <>
          <div className="flex items-center gap-1 mb-6" role="tablist">
            {tabs.map((tab) => (
              <button key={tab.key} role="tab" aria-selected={activeTab === tab.key} onClick={() => setActiveTab(tab.key)}
                className="px-4 py-2 text-sm font-medium rounded-lg transition-colors focus:outline-none"
                style={activeTab === tab.key ? { background: 'var(--accent)', color: '#fff' } : { color: 'var(--text-secondary)', background: 'transparent' }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* My Patients */}
          {activeTab === 'patients' && (
            <div>
              <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>My Patients</h2>
              {patientsLoading ? <PageSpinner /> : patientsError ? <p className="text-sm text-red-600">{patientsError}</p> : patients.length === 0 ? (
                <div className="rounded-xl border p-10 text-center" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  <p className="text-sm">No patients assigned yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 max-w-3xl">
                  {patients.map((p) => (
                    <button key={p.id} onClick={() => setSelectedPatient(p)}
                      className="flex items-center gap-4 rounded-xl border p-4 text-left transition-colors hover:shadow-md focus:outline-none"
                      style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0" style={{ background: 'var(--accent)' }}>
                        {((p.patientProfile?.name || p.email || 'P')[0] ?? 'P').toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>{p.patientProfile?.name || p.email}</p>
                        <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                          {p.email}{p.patientProfile?.age ? ` · Age ${p.patientProfile.age}` : ''}{p.patientProfile?.gender ? ` · ${p.patientProfile.gender}` : ''}
                          {p.patientProfile?.bloodType ? ` · ${p.patientProfile.bloodType}` : ''}
                        </p>
                      </div>
                      <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-secondary)' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Referrals */}
          {activeTab === 'referrals' && (
            <div>
              <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Referrals</h2>
              {referralsLoading ? <PageSpinner /> : referralsError ? <p className="text-sm text-red-600">{referralsError}</p> : (
                <div className="space-y-6 max-w-3xl">
                  {/* Received */}
                  <div>
                    <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>RECEIVED</h3>
                    {receivedReferrals.length === 0 ? (
                      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No received referrals.</p>
                    ) : (
                      <div className="space-y-3">
                        {receivedReferrals.map((r) => (
                          <div key={r.id} className="rounded-xl border p-4 shadow-sm" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
                            <div className="flex items-start justify-between gap-3 mb-2">
                              <div>
                                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                                  From: {r.fromDoctorEmail ?? 'Unknown Doctor'}
                                </p>
                                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                                  Patient: {r.patientProfile?.name || r.patientEmail || r.patientId}
                                </p>
                                {r.notes && <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{r.notes}</p>}
                              </div>
                              <StatusBadge status={r.status} />
                            </div>
                            {r.status === 'PENDING' && (
                              <div className="flex gap-2 mt-3">
                                <button onClick={() => handleReferralAction(r.id, 'accept')} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: '#16a34a' }}>Accept</button>
                                <button onClick={() => handleReferralAction(r.id, 'reject')} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: '#dc2626' }}>Reject</button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {/* Sent */}
                  <div>
                    <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>SENT</h3>
                    {sentReferrals.length === 0 ? (
                      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No sent referrals.</p>
                    ) : (
                      <div className="space-y-3">
                        {sentReferrals.map((r) => (
                          <div key={r.id} className="rounded-xl border p-4 shadow-sm" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                                  To: {r.toDoctorEmail ?? 'Unknown Doctor'}
                                </p>
                                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                                  Patient: {r.patientProfile?.name || r.patientEmail || r.patientId}
                                </p>
                                {r.notes && <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{r.notes}</p>}
                              </div>
                              <StatusBadge status={r.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* My Profile */}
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
                    <input
                      type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (555) 000-0000" autoComplete="tel"
                      className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      style={inputStyle}
                    />
                  </div>
                  <button type="submit" disabled={savingPhone} className="px-5 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60 flex items-center gap-2" style={{ background: 'var(--accent)' }}>
                    {savingPhone && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                    {savingPhone ? 'Saving…' : 'Save Phone'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </Layout>
  )
}
