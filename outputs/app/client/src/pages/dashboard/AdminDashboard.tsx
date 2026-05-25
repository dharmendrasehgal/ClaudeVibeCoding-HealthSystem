import React, { useState, useEffect, useCallback } from 'react'
import {
  PieChart, Pie, Cell, Tooltip as ReTooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
} from 'recharts'
import Layout from '../../components/Layout'
import StatCard from '../../components/StatCard'
import UserTable from '../../components/UserTable'
import ThemeSelector from '../../components/ThemeSelector'
import { PageSpinner } from '../../components/Spinner'
import api from '../../api/axios'
import { useToast } from '../../contexts/ToastContext'
import type { Analytics, AuditEntry, User, Role, PatientProfile, DoctorProfile } from '../../types'

type Tab = 'analytics' | 'users' | 'themes' | 'health' | 'audit' | 'settings'

interface FullUser extends User {
  isActive?: boolean
  patientProfile?: PatientProfile | null
  doctorProfile?: DoctorProfile | null
  hodProfile?: { name?: string; department?: string } | null
  createdAt?: string
  updatedAt?: string
}

type UserRole = Exclude<Role, 'ADMIN'>

interface SystemHealth {
  status: string
  db: string
  ollama: string
  uptime: number
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return `${h}h ${m}m ${s}s`
}

function formatTimestamp(iso: string): string {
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

function StatusDot({ status }: { status: string }) {
  const ok = status === 'ok' || status === 'connected' || status === 'online'
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${ok ? 'text-green-700' : 'text-red-700'}`}>
      <span className={`w-2 h-2 rounded-full ${ok ? 'bg-green-500' : 'bg-red-500'}`} />
      {status}
    </span>
  )
}

function UserDetailModal({ userId, onClose }: { userId: string; onClose: () => void }) {
  const [data, setData] = useState<FullUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<{ user: FullUser }>(`/api/admin/users/${userId}`)
      .then((res) => setData(res.data.user))
      .catch(() => setError('Failed to load user.'))
      .finally(() => setLoading(false))
  }, [userId])

  const profile = data?.patientProfile ?? data?.doctorProfile ?? data?.hodProfile ?? null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }} role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl border shadow-xl overflow-hidden" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
          <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>User Detail</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 focus:outline-none" aria-label="Close">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6 overflow-y-auto max-h-[70vh]">
          {loading ? <PageSpinner /> : error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : data ? (
            <dl className="space-y-3">
              {([
                ['Email', data.email],
                ['Role', data.role],
                ['Status', data.isActive !== false ? 'Active' : 'Inactive'],
                ['Created', data.createdAt ? new Date(data.createdAt).toLocaleDateString() : undefined],
                // Profile fields
                ['Name', (profile as any)?.name],
                ['Specialization', (profile as any)?.specialization],
                ['Department', (profile as any)?.department],
                ['Age', (profile as any)?.age],
                ['Gender', (profile as any)?.gender],
                ['Blood Type', (profile as any)?.bloodType],
                ['Medical History', (profile as any)?.medicalHistory],
                ['Medications', (profile as any)?.medications],
                ['Allergies', (profile as any)?.allergies],
                ['Primary Complaint', (profile as any)?.primaryComplaint],
                ['Emergency Contact', (profile as any)?.emergencyContactName],
                ['Insurance ID', (profile as any)?.insuranceId],
              ] as [string, unknown][])
                .filter(([, v]) => v !== null && v !== undefined && v !== '')
                .map(([label, value]) => (
                  <div key={label} className="flex gap-4">
                    <dt className="text-xs font-semibold uppercase tracking-wider w-36 flex-shrink-0 mt-0.5" style={{ color: 'var(--text-secondary)' }}>{label}</dt>
                    <dd className="text-sm flex-1" style={{ color: 'var(--text-primary)' }}>{String(value)}</dd>
                  </div>
                ))
              }
            </dl>
          ) : null}
        </div>
        <div className="px-6 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium border focus:outline-none" style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}>Close</button>
        </div>
      </div>
    </div>
  )
}

interface BulkConfirmModalProps {
  role: UserRole
  onConfirm: () => Promise<void>
  onClose: () => void
}

function BulkConfirmModal({ role, onConfirm, onClose }: BulkConfirmModalProps) {
  const [loading, setLoading] = useState(false)

  const handleConfirm = async () => {
    setLoading(true)
    try {
      await onConfirm()
      onClose()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.5)' }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm rounded-2xl border shadow-xl p-6"
        style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            Confirm Bulk Clear
          </h3>
        </div>
        <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
          This will permanently delete all <strong>{role}</strong> users. This action cannot be undone.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-lg text-sm font-medium border focus:outline-none"
            style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 focus:outline-none disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {loading ? 'Deleting…' : 'Delete All'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<Tab>('analytics')

  // Analytics
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState('')

  // Users
  const [users, setUsers] = useState<User[]>([])
  const [userRole, setUserRole] = useState<UserRole>('DOCTOR')
  const [usersLoading, setUsersLoading] = useState(false)
  const [usersError, setUsersError] = useState('')
  const [bulkTarget, setBulkTarget] = useState<UserRole | null>(null)

  // Health
  const [health, setHealth] = useState<SystemHealth | null>(null)
  const [healthLoading, setHealthLoading] = useState(false)
  const [healthError, setHealthError] = useState('')

  // Audit
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([])
  const [auditPage, setAuditPage] = useState(1)
  const [auditTotal, setAuditTotal] = useState(0)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState('')
  const AUDIT_LIMIT = 20

  // Themes
  const [themeApplying, setThemeApplying] = useState(false)

  // User detail modal
  const [detailUserId, setDetailUserId] = useState<string | null>(null)

  // Settings
  const [clinicNameInput, setClinicNameInput] = useState('')
  const [savingClinicName, setSavingClinicName] = useState(false)

  const fetchAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    setAnalyticsError('')
    try {
      const res = await api.get<Analytics>('/api/admin/analytics')
      setAnalytics(res.data)
    } catch {
      setAnalyticsError('Failed to load analytics.')
    } finally {
      setAnalyticsLoading(false)
    }
  }, [])

  const fetchUsers = useCallback(async (role: UserRole) => {
    setUsersLoading(true)
    setUsersError('')
    try {
      const res = await api.get<{ users: User[] }>(`/api/admin/users?role=${role}`)
      setUsers(res.data.users ?? [])
    } catch {
      setUsersError('Failed to load users.')
    } finally {
      setUsersLoading(false)
    }
  }, [])

  const fetchHealth = useCallback(async () => {
    setHealthLoading(true)
    setHealthError('')
    try {
      const res = await api.get<SystemHealth>('/api/admin/health')
      setHealth(res.data)
    } catch {
      setHealthError('Failed to fetch health status.')
    } finally {
      setHealthLoading(false)
    }
  }, [])

  const fetchAudit = useCallback(async (page: number) => {
    setAuditLoading(true)
    setAuditError('')
    try {
      const res = await api.get<{ logs: AuditEntry[]; pagination: { total: number; totalPages: number } }>(
        `/api/admin/audit-log?page=${page}&limit=${AUDIT_LIMIT}`
      )
      setAuditLog(res.data.logs ?? [])
      setAuditTotal(res.data.pagination?.total ?? 0)
    } catch {
      setAuditError('Failed to load audit log.')
    } finally {
      setAuditLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'analytics') fetchAnalytics()
    else if (activeTab === 'users') fetchUsers(userRole)
    else if (activeTab === 'health') fetchHealth()
    else if (activeTab === 'audit') fetchAudit(auditPage)
  }, [activeTab, fetchAnalytics, fetchHealth, fetchAudit, auditPage])

  useEffect(() => {
    if (activeTab === 'users') fetchUsers(userRole)
  }, [userRole, activeTab, fetchUsers])

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Deactivate this user?')) return
    try {
      await api.delete(`/api/admin/users/${userId}`)
      setUsers((prev) => prev.filter((u) => u.id !== userId))
      showToast('User deactivated.', 'success')
    } catch {
      showToast('Failed to deactivate user.', 'error')
    }
  }

  const handleBulkClear = async () => {
    if (!bulkTarget) return
    try {
      await api.delete(`/api/admin/users/bulk?role=${bulkTarget}`)
      showToast(`All ${bulkTarget} users cleared.`, 'success')
      await fetchUsers(userRole)
    } catch {
      showToast('Bulk clear failed.', 'error')
      throw new Error('bulk clear failed')
    }
  }

  const handleApplyThemeToAll = async () => {
    const stored = localStorage.getItem('health-theme') ?? 'light'
    setThemeApplying(true)
    try {
      await api.put('/api/admin/theme', { theme: stored, applyToAll: true })
      showToast('Theme applied to all staff.', 'success')
    } catch {
      showToast('Failed to apply theme.', 'error')
    } finally {
      setThemeApplying(false)
    }
  }

  const handleSaveClinicName = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clinicNameInput.trim()) return
    setSavingClinicName(true)
    try {
      await api.put('/api/admin/settings', { key: 'clinic_name', value: clinicNameInput.trim() })
      showToast('Clinic name updated. Refresh to see changes.', 'success')
    } catch {
      showToast('Failed to update clinic name.', 'error')
    } finally {
      setSavingClinicName(false)
    }
  }

  // Pre-fill clinic name when settings tab opens
  useEffect(() => {
    if (activeTab === 'settings') {
      api.get<Record<string, string>>('/api/settings')
        .then((res) => setClinicNameInput(res.data.clinic_name ?? ''))
        .catch(() => {})
    }
  }, [activeTab])

  const USER_ROLES: UserRole[] = ['HOD', 'DOCTOR', 'ASSISTANT', 'PATIENT']

  const tabs: { key: Tab; label: string }[] = [
    { key: 'analytics', label: 'Analytics' },
    { key: 'users', label: 'Users' },
    { key: 'themes', label: 'Themes' },
    { key: 'health', label: 'System Health' },
    { key: 'audit', label: 'Audit Log' },
    { key: 'settings', label: 'Settings' },
  ]

  return (
    <Layout role="ADMIN">
      {/* Tabs */}
      <div className="flex items-center gap-1 mb-6 flex-wrap" role="tablist">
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

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              System Analytics
            </h2>
            <button
              onClick={fetchAnalytics}
              disabled={analyticsLoading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors hover:bg-gray-50 focus:outline-none disabled:opacity-60"
              style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
            >
              <svg className={`w-4 h-4 ${analyticsLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>

          {analyticsLoading ? (
            <PageSpinner />
          ) : analyticsError ? (
            <p className="text-sm text-red-600">{analyticsError}</p>
          ) : analytics ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
                <StatCard
                  label="Patients"
                  value={analytics.totalPatients}
                  icon={
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  }
                />
                <StatCard
                  label="Doctors"
                  value={analytics.totalDoctors}
                  accentColor="#0284c7"
                  icon={
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  }
                />
                <StatCard
                  label="HODs"
                  value={analytics.totalHODs}
                  accentColor="#7c3aed"
                  icon={
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  }
                />
                <StatCard
                  label="Assistants"
                  value={analytics.totalAssistants}
                  accentColor="#0f766e"
                  icon={
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  }
                />
                <StatCard
                  label="Assignments"
                  value={analytics.totalAssignments}
                  accentColor="#d97706"
                  icon={
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  }
                />
                <StatCard
                  label="Notes"
                  value={analytics.totalNotes}
                  accentColor="#be185d"
                  icon={
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  }
                />
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="rounded-xl border shadow-sm p-5" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
                  <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Role Distribution</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Patients', value: analytics.totalPatients },
                          { name: 'Doctors', value: analytics.totalDoctors },
                          { name: 'HODs', value: analytics.totalHODs },
                          { name: 'Assistants', value: analytics.totalAssistants },
                        ]}
                        cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, value }) => `${name}: ${value}`}
                      >
                        {['#0284c7', '#7c3aed', '#0f766e', '#d97706'].map((color, i) => (
                          <Cell key={i} fill={color} />
                        ))}
                      </Pie>
                      <ReTooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="rounded-xl border shadow-sm p-5" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
                  <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Assignments & Notes</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={[
                      { name: 'Assignments', value: analytics.totalAssignments },
                      { name: 'Notes', value: analytics.totalNotes },
                    ]}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <ReTooltip />
                      <Bar dataKey="value" fill="#0284c7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Recent Activity */}
              <h3 className="font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
                Recent Activity
              </h3>
              {analytics.recentActivity.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  No recent activity.
                </p>
              ) : (
                <div
                  className="rounded-xl border overflow-hidden shadow-sm"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                        {['User', 'Action', 'Entity', 'Time'].map((h) => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.recentActivity.slice(0, 10).map((entry, idx) => (
                        <tr
                          key={entry.id}
                          style={{
                            background: idx % 2 === 0 ? 'var(--card-bg)' : 'var(--bg-secondary)',
                            borderBottom: '1px solid var(--border)',
                          }}
                        >
                          <td className="px-4 py-3" style={{ color: 'var(--text-primary)' }}>
                            {entry.user?.email ?? '—'}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-block text-xs font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                              {entry.action}
                            </span>
                          </td>
                          <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>
                            {entry.entityType}
                          </td>
                          <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {formatTimestamp(entry.timestamp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              User Management
            </h2>
            <button
              onClick={() => setBulkTarget(userRole)}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors focus:outline-none"
            >
              Bulk Clear {userRole}s
            </button>
          </div>

          {/* Role filter tabs */}
          <div className="flex items-center gap-1 mb-4 flex-wrap" role="tablist">
            {USER_ROLES.map((r) => (
              <button
                key={r}
                role="tab"
                aria-selected={userRole === r}
                onClick={() => setUserRole(r)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors focus:outline-none"
                style={
                  userRole === r
                    ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' }
                    : { color: 'var(--text-secondary)', borderColor: 'var(--border)', background: 'transparent' }
                }
              >
                {r}
              </button>
            ))}
          </div>

          {usersLoading ? (
            <PageSpinner />
          ) : usersError ? (
            <p className="text-sm text-red-600">{usersError}</p>
          ) : (
            <UserTable
              users={users}
              onEdit={(u) => setDetailUserId(u.id)}
              onDelete={handleDeleteUser}
            />
          )}
        </div>
      )}

      {/* Themes Tab */}
      {activeTab === 'themes' && (
        <div className="max-w-lg">
          <h2 className="text-lg font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>
            Theme Settings
          </h2>

          <div
            className="rounded-xl border shadow-sm p-6 mb-4"
            style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
          >
            <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>
              Personal Theme
            </h3>
            <ThemeSelector />
          </div>

          <div
            className="rounded-xl border shadow-sm p-6"
            style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
          >
            <h3 className="font-semibold text-sm mb-2" style={{ color: 'var(--text-primary)' }}>
              Apply to All Staff
            </h3>
            <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
              Apply your current theme selection to all staff members' preferences.
            </p>
            <button
              onClick={handleApplyThemeToAll}
              disabled={themeApplying}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 flex items-center gap-2"
              style={{ background: 'var(--accent)' }}
            >
              {themeApplying && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {themeApplying ? 'Applying…' : 'Apply Theme to All Staff'}
            </button>
          </div>
        </div>
      )}

      {/* System Health Tab */}
      {activeTab === 'health' && (
        <div className="max-w-2xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              System Health
            </h2>
            <button
              onClick={fetchHealth}
              disabled={healthLoading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors hover:bg-gray-50 focus:outline-none disabled:opacity-60"
              style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
            >
              <svg className={`w-4 h-4 ${healthLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>

          {healthLoading ? (
            <PageSpinner />
          ) : healthError ? (
            <div
              className="rounded-xl border p-5 text-sm text-red-600"
              style={{ background: '#fef2f2', borderColor: '#fca5a5' }}
            >
              {healthError}
            </div>
          ) : health ? (
            <div className="space-y-4">
              <div
                className="rounded-xl border p-5 shadow-sm flex items-center justify-between"
                style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                    </svg>
                  </div>
                  <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                    Database
                  </span>
                </div>
                <StatusDot status={health.db} />
              </div>

              <div
                className="rounded-xl border p-5 shadow-sm flex items-center justify-between"
                style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                    Ollama (AI)
                  </span>
                </div>
                <StatusDot status={health.ollama} />
              </div>

              <div
                className="rounded-xl border p-5 shadow-sm flex items-center justify-between"
                style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                    Uptime
                  </span>
                </div>
                <span className="text-sm font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                  {formatUptime(health.uptime)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Click Refresh to check system health.
            </p>
          )}
        </div>
      )}

      {/* Audit Log Tab */}
      {activeTab === 'audit' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Audit Log
            </h2>
            <button
              onClick={() => fetchAudit(auditPage)}
              disabled={auditLoading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors hover:bg-gray-50 focus:outline-none disabled:opacity-60"
              style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
            >
              <svg className={`w-4 h-4 ${auditLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>

          {auditLoading ? (
            <PageSpinner />
          ) : auditError ? (
            <p className="text-sm text-red-600">{auditError}</p>
          ) : auditLog.length === 0 ? (
            <div
              className="rounded-xl border p-10 text-center"
              style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              <p className="text-sm">No audit entries found.</p>
            </div>
          ) : (
            <>
              <div
                className="rounded-xl border overflow-hidden shadow-sm"
                style={{ borderColor: 'var(--border)' }}
              >
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                      {['User', 'Action', 'Entity Type', 'Entity ID', 'Timestamp'].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {auditLog.map((entry, idx) => (
                      <tr
                        key={entry.id}
                        style={{
                          background: idx % 2 === 0 ? 'var(--card-bg)' : 'var(--bg-secondary)',
                          borderBottom: '1px solid var(--border)',
                        }}
                      >
                        <td className="px-4 py-3" style={{ color: 'var(--text-primary)' }}>
                          {entry.user?.email ?? '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block text-xs font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                            {entry.action}
                          </span>
                        </td>
                        <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>
                          {entry.entityType}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {entry.entityId?.slice(0, 8)}…
                        </td>
                        <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {formatTimestamp(entry.timestamp)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {auditTotal > AUDIT_LIMIT && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Page {auditPage} of {Math.ceil(auditTotal / AUDIT_LIMIT)}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                      disabled={auditPage === 1 || auditLoading}
                      className="px-3 py-1.5 rounded-lg border text-sm font-medium disabled:opacity-50 focus:outline-none"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setAuditPage((p) => p + 1)}
                      disabled={auditPage >= Math.ceil(auditTotal / AUDIT_LIMIT) || auditLoading}
                      className="px-3 py-1.5 rounded-lg border text-sm font-medium disabled:opacity-50 focus:outline-none"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="max-w-md">
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Clinic Settings</h2>
          <div className="rounded-xl border shadow-sm p-6" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
            <form onSubmit={handleSaveClinicName} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>Clinic Name</label>
                <input
                  type="text" value={clinicNameInput} onChange={(e) => setClinicNameInput(e.target.value)}
                  placeholder="e.g. City General Hospital"
                  className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
                <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Displayed on login page and dashboards.</p>
              </div>
              <button type="submit" disabled={savingClinicName || !clinicNameInput.trim()}
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60 flex items-center gap-2"
                style={{ background: 'var(--accent)' }}
              >
                {savingClinicName && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {savingClinicName ? 'Saving…' : 'Save Clinic Name'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      {detailUserId && (
        <UserDetailModal userId={detailUserId} onClose={() => setDetailUserId(null)} />
      )}

      {/* Bulk confirm modal */}
      {bulkTarget && (
        <BulkConfirmModal
          role={bulkTarget}
          onConfirm={handleBulkClear}
          onClose={() => setBulkTarget(null)}
        />
      )}
    </Layout>
  )
}
