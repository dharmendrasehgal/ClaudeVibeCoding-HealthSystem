import React, { useState, useEffect, useCallback } from 'react'
import Layout from '../../components/Layout'
import { PageSpinner } from '../../components/Spinner'
import api from '../../api/axios'
import { useToast } from '../../contexts/ToastContext'
import { useAuth } from '../../contexts/AuthContext'
import type { DoctorProfile, PatientProfile } from '../../types'

type Tab = 'doctors' | 'patients' | 'assignments' | 'profile'

interface DoctorUser {
  id: string
  email: string
  doctorProfile: DoctorProfile | null
}

interface PatientUser {
  id: string
  email: string
  patientProfile: PatientProfile | null
}

// Shape returned by GET /api/hod/assignments
interface HODAssignment {
  id: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
  doctorEmail: string
  doctorProfile: DoctorProfile | null
  patientEmail: string
  patientProfile: PatientProfile | null
  assignedByEmail: string
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-800',
    APPROVED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
  }
  return (
    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${map[status] ?? 'bg-gray-100 text-gray-700'}`}>
      {status}
    </span>
  )
}

interface ReassignModalProps {
  patient: PatientUser
  doctors: DoctorUser[]
  onClose: () => void
  onReassign: (patientId: string, doctorId: string) => Promise<void>
}

function ReassignModal({ patient, doctors, onClose, onReassign }: ReassignModalProps) {
  const [selectedDoctor, setSelectedDoctor] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDoctor) return
    setLoading(true)
    try {
      await onReassign(patient.id, selectedDoctor)
      onClose()
    } finally {
      setLoading(false)
    }
  }

  const patientName = patient.patientProfile?.name || patient.email || 'Patient'

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.5)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Reassign patient"
    >
      <div
        className="w-full max-w-md rounded-2xl border shadow-xl p-6"
        style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            Reassign Patient
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 focus:outline-none"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
          Reassign <strong>{patientName}</strong> to a new doctor.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reassign-doctor"
              className="block text-sm font-medium mb-1.5"
              style={{ color: 'var(--text-primary)' }}
            >
              Select Doctor
            </label>
            <select
              id="reassign-doctor"
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              required
            >
              <option value="">Select a doctor…</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.doctorProfile?.name || d.email}
                  {d.doctorProfile?.specialization ? ` — ${d.doctorProfile.specialization}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-lg text-sm font-medium border transition-colors focus:outline-none"
              style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !selectedDoctor}
              className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 flex items-center justify-center gap-2"
              style={{ background: 'var(--accent)' }}
            >
              {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {loading ? 'Reassigning…' : 'Reassign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function HODDashboard() {
  const { user, updateProfile } = useAuth()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<Tab>('doctors')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [savingPhone, setSavingPhone] = useState(false)

  const [doctors, setDoctors] = useState<DoctorUser[]>([])
  const [doctorsLoading, setDoctorsLoading] = useState(false)
  const [doctorsError, setDoctorsError] = useState('')

  const [patients, setPatients] = useState<PatientUser[]>([])
  const [patientsLoading, setPatientsLoading] = useState(false)
  const [patientsError, setPatientsError] = useState('')

  const [assignments, setAssignments] = useState<HODAssignment[]>([])
  const [assignmentsLoading, setAssignmentsLoading] = useState(false)
  const [assignmentsError, setAssignmentsError] = useState('')

  const [reassignTarget, setReassignTarget] = useState<PatientUser | null>(null)
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)

  const fetchDoctors = useCallback(async () => {
    setDoctorsLoading(true)
    setDoctorsError('')
    try {
      const res = await api.get<{ doctors: DoctorUser[] }>('/api/hod/doctors')
      setDoctors(res.data?.doctors ?? [])
    } catch {
      setDoctorsError('Failed to load doctors.')
    } finally {
      setDoctorsLoading(false)
    }
  }, [])

  const fetchPatients = useCallback(async () => {
    setPatientsLoading(true)
    setPatientsError('')
    try {
      const res = await api.get<{ patients: PatientUser[] }>('/api/hod/patients')
      setPatients(res.data?.patients ?? [])
    } catch {
      setPatientsError('Failed to load patients.')
    } finally {
      setPatientsLoading(false)
    }
  }, [])

  const fetchAssignments = useCallback(async () => {
    setAssignmentsLoading(true)
    setAssignmentsError('')
    try {
      const res = await api.get<{ assignments: HODAssignment[] }>('/api/hod/assignments')
      setAssignments(res.data?.assignments ?? [])
    } catch {
      setAssignmentsError('Failed to load assignments.')
    } finally {
      setAssignmentsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'doctors') fetchDoctors()
    else if (activeTab === 'patients') { fetchPatients(); fetchDoctors() }
    else if (activeTab === 'assignments') fetchAssignments()
  }, [activeTab, fetchDoctors, fetchPatients, fetchAssignments])

  const handleReassign = async (patientId: string, newDoctorId: string) => {
    try {
      await api.put(`/api/hod/patients/${patientId}/reassign`, { newDoctorId })
      showToast('Patient reassigned successfully.', 'success')
      await fetchPatients()
    } catch {
      showToast('Failed to reassign patient.', 'error')
      throw new Error('reassign failed')
    }
  }

  const handleAssignmentAction = async (assignmentId: string, action: 'approve' | 'reject') => {
    setActionLoadingId(assignmentId + action)
    try {
      await api.put(`/api/hod/assignments/${assignmentId}/${action}`)
      showToast(`Assignment ${action}d.`, 'success')
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === assignmentId ? { ...a, status: action === 'approve' ? 'APPROVED' : 'REJECTED' } : a
        )
      )
    } catch {
      showToast(`Failed to ${action} assignment.`, 'error')
    } finally {
      setActionLoadingId(null)
    }
  }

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

  const tabs: { key: Tab; label: string }[] = [
    { key: 'doctors', label: 'Doctors' },
    { key: 'patients', label: 'Patients' },
    { key: 'assignments', label: 'Pending Assignments' },
    { key: 'profile', label: 'My Profile' },
  ]

  const inputStyle = { background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }

  return (
    <Layout role="HOD">
      {/* Tabs */}
      <div className="flex items-center gap-1 mb-6" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors focus:outline-none"
            style={
              activeTab === tab.key
                ? { background: 'var(--accent)', color: '#fff' }
                : { color: 'var(--text-secondary)', background: 'transparent' }
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Doctors Tab */}
      {activeTab === 'doctors' && (
        <div>
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Department Doctors
          </h2>
          {doctorsLoading ? (
            <PageSpinner />
          ) : doctorsError ? (
            <p className="text-sm text-red-600">{doctorsError}</p>
          ) : doctors.length === 0 ? (
            <div
              className="rounded-xl border p-10 text-center"
              style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              <p className="text-sm">No doctors found.</p>
            </div>
          ) : (
            <div
              className="rounded-xl border overflow-hidden shadow-sm"
              style={{ borderColor: 'var(--border)' }}
            >
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                    {['Name', 'Email', 'Specialization', 'Department'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {doctors.map((d, idx) => (
                    <tr
                      key={d.id}
                      style={{
                        background: idx % 2 === 0 ? 'var(--card-bg)' : 'var(--bg-secondary)',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <td className="px-4 py-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                        {d.doctorProfile?.name || '—'}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>
                        {d.email}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-primary)' }}>
                        {d.doctorProfile?.specialization || '—'}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-primary)' }}>
                        {d.doctorProfile?.department || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Patients Tab */}
      {activeTab === 'patients' && (
        <div>
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Patients
          </h2>
          {patientsLoading ? (
            <PageSpinner />
          ) : patientsError ? (
            <p className="text-sm text-red-600">{patientsError}</p>
          ) : patients.length === 0 ? (
            <div
              className="rounded-xl border p-10 text-center"
              style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              <p className="text-sm">No patients found.</p>
            </div>
          ) : (
            <div
              className="rounded-xl border overflow-hidden shadow-sm"
              style={{ borderColor: 'var(--border)' }}
            >
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                    {['Name', 'Email', 'Age', 'Gender', 'Actions'].map((h) => (
                      <th
                        key={h}
                        className={`${h === 'Actions' ? 'text-right' : 'text-left'} px-4 py-3 text-xs font-semibold uppercase tracking-wider`}
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p, idx) => (
                    <tr
                      key={p.id}
                      style={{
                        background: idx % 2 === 0 ? 'var(--card-bg)' : 'var(--bg-secondary)',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <td className="px-4 py-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                        {p.patientProfile?.name || '—'}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>
                        {p.email}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-primary)' }}>
                        {p.patientProfile?.age ?? '—'}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-primary)' }}>
                        {p.patientProfile?.gender || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setReassignTarget(p)}
                          className="px-3 py-1 text-xs font-medium rounded-lg border transition-colors hover:bg-blue-50 focus:outline-none"
                          style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                        >
                          Reassign
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Assignments Tab */}
      {activeTab === 'assignments' && (
        <div>
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Pending Assignments
          </h2>
          {assignmentsLoading ? (
            <PageSpinner />
          ) : assignmentsError ? (
            <p className="text-sm text-red-600">{assignmentsError}</p>
          ) : assignments.length === 0 ? (
            <div
              className="rounded-xl border p-10 text-center"
              style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              <p className="text-sm">No pending assignments.</p>
            </div>
          ) : (
            <div className="space-y-3 max-w-3xl">
              {assignments.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border p-4 shadow-sm flex items-center justify-between gap-4"
                  style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <StatusBadge status={a.status} />
                      <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                        #{a.id.slice(0, 8)}
                      </span>
                    </div>
                    <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
                      <span className="font-medium">Doctor:</span>{' '}
                      {a.doctorProfile?.name || a.doctorEmail || '—'}
                    </p>
                    <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
                      <span className="font-medium">Patient:</span>{' '}
                      {a.patientProfile?.name || a.patientEmail || '—'}
                    </p>
                    {a.assignedByEmail && (
                      <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                        Assigned by: {a.assignedByEmail}
                      </p>
                    )}
                  </div>

                  {a.status === 'PENDING' && (
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleAssignmentAction(a.id, 'approve')}
                        disabled={actionLoadingId === a.id + 'approve'}
                        className="px-4 py-1.5 text-xs font-semibold text-white rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-60 flex items-center gap-1.5 focus:outline-none"
                      >
                        {actionLoadingId === a.id + 'approve' && (
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        )}
                        Approve
                      </button>
                      <button
                        onClick={() => handleAssignmentAction(a.id, 'reject')}
                        disabled={actionLoadingId === a.id + 'reject'}
                        className="px-4 py-1.5 text-xs font-semibold text-white rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 flex items-center gap-1.5 focus:outline-none"
                      >
                        {actionLoadingId === a.id + 'reject' && (
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        )}
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* My Profile Tab */}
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

      {/* Reassign Modal */}
      {reassignTarget && (
        <ReassignModal
          patient={reassignTarget}
          doctors={doctors}
          onClose={() => setReassignTarget(null)}
          onReassign={handleReassign}
        />
      )}
    </Layout>
  )
}
