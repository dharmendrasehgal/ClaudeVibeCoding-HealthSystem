import React, { useState, useEffect, useCallback } from 'react'
import Layout from '../../components/Layout'
import LLMSuggestInput from '../../components/LLMSuggestInput'
import NoteCard from '../../components/NoteCard'
import { PageSpinner } from '../../components/Spinner'
import api from '../../api/axios'
import { useToast } from '../../contexts/ToastContext'
import { useAuth } from '../../contexts/AuthContext'
import type { PatientProfile, Note } from '../../types'

type Tab = 'profile' | 'notes'

const CHRONIC_OPTIONS = [
  'Diabetes', 'Hypertension', 'Asthma', 'Heart Disease', 'Arthritis',
  'COPD', 'Depression', 'Anxiety', 'Obesity', 'Thyroid Disorder',
  'Kidney Disease', 'Cancer (History)', 'Stroke (History)', 'Epilepsy', 'Migraine',
]

const SYMPTOM_OPTIONS = [
  'Fever', 'Cough', 'Fatigue', 'Shortness of Breath', 'Chest Pain',
  'Headache', 'Nausea', 'Vomiting', 'Diarrhea', 'Dizziness',
  'Joint Pain', 'Back Pain', 'Loss of Appetite', 'Night Sweats', 'Swelling',
]

interface ProfileForm extends Omit<PatientProfile, 'id' | 'userId'> {}

const DEFAULT_PROFILE: ProfileForm = {
  name: '', age: 0, gender: '', medicalHistory: '', medications: '', allergies: '',
  bloodType: '', heightCm: 0, weightKg: 0, systolicBp: 0, diastolicBp: 0, heartRate: 0,
  primaryComplaint: '', emergencyContactName: '', emergencyContactPhone: '', insuranceId: '',
  chronicConditions: [], surgicalHistory: '', familyHistory: '',
  smokingStatus: 'Never', alcoholConsumption: 'Never', vaccinationRecords: '', currentSymptoms: [],
}

function calcBMI(heightCm: number, weightKg: number): string {
  if (!heightCm || !weightKg) return '—'
  const bmi = weightKg / Math.pow(heightCm / 100, 2)
  return bmi.toFixed(1)
}

function CollapsibleCard({ title, defaultOpen = true, children }: {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-xl border shadow-sm overflow-hidden" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-left focus:outline-none"
        style={{ background: 'var(--bg-secondary)' }}
      >
        <span className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{title}</span>
        <svg
          className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
          style={{ color: 'var(--text-secondary)' }}
          fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && <div className="p-5 space-y-4">{children}</div>}
    </div>
  )
}

function CheckboxGrid({ options, selected, onChange }: {
  options: string[]
  selected: string[]
  onChange: (val: string[]) => void
}) {
  const toggle = (opt: string) => {
    onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt])
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {options.map((opt) => (
        <label key={opt} className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={selected.includes(opt)}
            onChange={() => toggle(opt)}
            className="rounded"
          />
          <span className="text-sm" style={{ color: 'var(--text-primary)' }}>{opt}</span>
        </label>
      ))}
    </div>
  )
}

function NumericInput({ label, value, onChange, min, max, unit, readOnly }: {
  label: string; value: number; onChange?: (v: number) => void
  min?: number; max?: number; unit?: string; readOnly?: boolean
}) {
  const inputStyle = { background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
        {label}{unit && <span className="font-normal text-xs ml-1" style={{ color: 'var(--text-secondary)' }}>({unit})</span>}
      </label>
      <input
        type="number" min={min} max={max}
        value={value || ''} readOnly={readOnly}
        onChange={(e) => onChange?.(Number(e.target.value) || 0)}
        className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        style={{ ...inputStyle, opacity: readOnly ? 0.7 : 1 }}
      />
    </div>
  )
}

function TextInput({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  const inputStyle = { background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>{label}</label>
      <input
        type={type} value={value} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        style={inputStyle}
      />
    </div>
  )
}

function SelectInput({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: string[]
}) {
  const inputStyle = { background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>{label}</label>
      <select
        value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        style={inputStyle}
      >
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )
}

export default function PatientDashboard() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<Tab>('profile')

  const [profile, setProfile] = useState<ProfileForm>(DEFAULT_PROFILE)
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [saving, setSaving] = useState(false)

  const [notes, setNotes] = useState<Note[]>([])
  const [notesLoading, setNotesLoading] = useState(false)
  const [notesError, setNotesError] = useState('')

  useEffect(() => {
    const fetchProfile = async () => {
      setProfileLoading(true)
      setProfileError('')
      try {
        const res = await api.get<{ profile: PatientProfile }>('/api/patient/profile')
        const p = res.data?.profile
        if (p) {
          setProfile({
            name: p.name ?? '',
            age: p.age ?? 0,
            gender: p.gender ?? '',
            medicalHistory: p.medicalHistory ?? '',
            medications: p.medications ?? '',
            allergies: p.allergies ?? '',
            bloodType: p.bloodType ?? '',
            heightCm: p.heightCm ?? 0,
            weightKg: p.weightKg ?? 0,
            systolicBp: p.systolicBp ?? 0,
            diastolicBp: p.diastolicBp ?? 0,
            heartRate: p.heartRate ?? 0,
            primaryComplaint: p.primaryComplaint ?? '',
            emergencyContactName: p.emergencyContactName ?? '',
            emergencyContactPhone: p.emergencyContactPhone ?? '',
            insuranceId: p.insuranceId ?? '',
            chronicConditions: p.chronicConditions ?? [],
            surgicalHistory: p.surgicalHistory ?? '',
            familyHistory: p.familyHistory ?? '',
            smokingStatus: p.smokingStatus ?? 'Never',
            alcoholConsumption: p.alcoholConsumption ?? 'Never',
            vaccinationRecords: p.vaccinationRecords ?? '',
            currentSymptoms: p.currentSymptoms ?? [],
          })
        }
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status
        if (status !== 404) setProfileError('Failed to load profile. Please refresh.')
      } finally {
        setProfileLoading(false)
      }
    }
    fetchProfile()
  }, [])

  useEffect(() => {
    if (activeTab !== 'notes') return
    const fetchNotes = async () => {
      setNotesLoading(true)
      setNotesError('')
      try {
        const res = await api.get<{ notes: Note[] }>('/api/patient/notes')
        setNotes(res.data?.notes ?? [])
      } catch {
        setNotesError('Failed to load notes.')
      } finally {
        setNotesLoading(false)
      }
    }
    fetchNotes()
  }, [activeTab])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile.name.trim()) {
      showToast('Full name is required.', 'error')
      return
    }
    setSaving(true)
    try {
      await api.put('/api/patient/profile', profile)
      if (phone.trim() !== (user?.phone ?? '')) {
        await api.patch('/auth/me', { phone: phone.trim() })
      }
      showToast('Profile saved successfully.', 'success')
    } catch {
      showToast('Failed to save profile.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const set = useCallback(<K extends keyof ProfileForm>(field: K) => (value: ProfileForm[K]) => {
    setProfile((prev) => ({ ...prev, [field]: value }))
  }, [])

  const setNum = (field: keyof ProfileForm) => (v: number) => setProfile((prev) => ({ ...prev, [field]: v }))
  const setStr = (field: keyof ProfileForm) => (v: string) => setProfile((prev) => ({ ...prev, [field]: v }))

  const patientName = profile.name || user?.email || 'patient'
  const bmi = calcBMI(profile.heightCm ?? 0, profile.weightKg ?? 0)

  return (
    <Layout role="PATIENT">
      <div className="flex items-center gap-1 mb-6" role="tablist">
        {(['profile', 'notes'] as Tab[]).map((tab) => (
          <button
            key={tab} role="tab" aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors focus:outline-none"
            style={activeTab === tab ? { background: 'var(--accent)', color: '#fff' } : { color: 'var(--text-secondary)', background: 'transparent' }}
          >
            {tab === 'profile' ? 'My Profile' : 'Doctor Notes'}
          </button>
        ))}
      </div>

      {activeTab === 'profile' && (
        profileLoading ? <PageSpinner /> : profileError ? (
          <div className="text-sm text-red-600 py-4">{profileError}</div>
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-4 max-w-3xl">

            {/* Widget 1: Personal Info */}
            <CollapsibleCard title="1. Personal Information">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <LLMSuggestInput
                    label="Full Name *"
                    field="name"
                    context={`Patient intake form for ${patientName}`}
                    value={profile.name}
                    onChange={setStr('name')}
                    placeholder="Full legal name"
                  />
                </div>
                <NumericInput label="Age" value={profile.age} onChange={setNum('age')} min={0} max={150} unit="years" />
                <SelectInput
                  label="Gender" value={profile.gender}
                  onChange={setStr('gender')}
                  options={['', 'Male', 'Female', 'Non-binary', 'Prefer not to say']}
                />
                <SelectInput
                  label="Blood Type" value={profile.bloodType ?? ''}
                  onChange={setStr('bloodType')}
                  options={['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']}
                />
              </div>
            </CollapsibleCard>

            {/* Widget 2: Vitals */}
            <CollapsibleCard title="2. Vitals">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <NumericInput label="Height" value={profile.heightCm ?? 0} onChange={setNum('heightCm')} min={0} max={300} unit="cm" />
                <NumericInput label="Weight" value={profile.weightKg ?? 0} onChange={setNum('weightKg')} min={0} max={500} unit="kg" />
                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                    BMI <span className="font-normal text-xs" style={{ color: 'var(--text-secondary)' }}>(auto)</span>
                  </label>
                  <div className="w-full px-3 py-2 rounded-lg border text-sm" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)', opacity: 0.7 }}>
                    {bmi}
                  </div>
                </div>
                <NumericInput label="Systolic BP" value={profile.systolicBp ?? 0} onChange={setNum('systolicBp')} min={0} max={300} unit="mmHg" />
                <NumericInput label="Diastolic BP" value={profile.diastolicBp ?? 0} onChange={setNum('diastolicBp')} min={0} max={200} unit="mmHg" />
                <NumericInput label="Heart Rate" value={profile.heartRate ?? 0} onChange={setNum('heartRate')} min={0} max={300} unit="bpm" />
              </div>
            </CollapsibleCard>

            {/* Widget 3: Contact & Insurance */}
            <CollapsibleCard title="3. Contact & Insurance">
              <TextInput label="Mobile Number" value={phone} onChange={setPhone} placeholder="+1 (555) 000-0000" type="tel" />
              <div className="grid grid-cols-2 gap-4">
                <TextInput label="Emergency Contact Name" value={profile.emergencyContactName ?? ''} onChange={setStr('emergencyContactName')} placeholder="Contact name" />
                <TextInput label="Emergency Contact Phone" value={profile.emergencyContactPhone ?? ''} onChange={setStr('emergencyContactPhone')} placeholder="+1 (555) 000-0000" type="tel" />
              </div>
              <TextInput label="Insurance ID" value={profile.insuranceId ?? ''} onChange={setStr('insuranceId')} placeholder="Policy or member ID" />
            </CollapsibleCard>

            {/* Widget 4: Primary Complaint & Medical History */}
            <CollapsibleCard title="4. Primary Complaint & Medical History">
              <LLMSuggestInput
                label="Primary Complaint"
                field="primaryComplaint"
                context={`Patient intake for ${patientName}`}
                value={profile.primaryComplaint ?? ''}
                onChange={setStr('primaryComplaint')}
                placeholder="Main reason for visit…"
              />
              <LLMSuggestInput
                label="Medical History"
                field="medicalHistory"
                context={`Patient intake for ${patientName}`}
                value={profile.medicalHistory}
                onChange={setStr('medicalHistory')}
                placeholder="Past illnesses, conditions, hospitalizations…"
                multiline rows={4}
              />
            </CollapsibleCard>

            {/* Widget 5: Medications & Allergies */}
            <CollapsibleCard title="5. Medications & Allergies">
              <LLMSuggestInput
                label="Current Medications"
                field="medications"
                context={`Patient intake for ${patientName}`}
                value={profile.medications}
                onChange={setStr('medications')}
                placeholder="List current medications and dosages…"
                multiline rows={3}
              />
              <LLMSuggestInput
                label="Allergies"
                field="allergies"
                context={`Patient intake for ${patientName}`}
                value={profile.allergies}
                onChange={setStr('allergies')}
                placeholder="Drug allergies, food allergies, environmental…"
              />
            </CollapsibleCard>

            {/* Widget 6: Chronic Conditions & Lifestyle */}
            <CollapsibleCard title="6. Chronic Conditions & Lifestyle">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Chronic Conditions</label>
                <CheckboxGrid
                  options={CHRONIC_OPTIONS}
                  selected={profile.chronicConditions ?? []}
                  onChange={(v) => setProfile((prev) => ({ ...prev, chronicConditions: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <SelectInput
                  label="Smoking Status" value={profile.smokingStatus ?? 'Never'}
                  onChange={setStr('smokingStatus')}
                  options={['Never', 'Former', 'Current (Light)', 'Current (Heavy)']}
                />
                <SelectInput
                  label="Alcohol Consumption" value={profile.alcoholConsumption ?? 'Never'}
                  onChange={setStr('alcoholConsumption')}
                  options={['Never', 'Occasionally', 'Moderately', 'Heavily']}
                />
              </div>
            </CollapsibleCard>

            {/* Widget 7: History & Vaccination */}
            <CollapsibleCard title="7. History & Vaccination">
              <LLMSuggestInput
                label="Surgical History"
                field="surgicalHistory"
                context={`Patient intake for ${patientName}`}
                value={profile.surgicalHistory ?? ''}
                onChange={setStr('surgicalHistory')}
                placeholder="Past surgeries and procedures…"
                multiline rows={3}
              />
              <LLMSuggestInput
                label="Family History"
                field="familyHistory"
                context={`Patient intake for ${patientName}`}
                value={profile.familyHistory ?? ''}
                onChange={setStr('familyHistory')}
                placeholder="Relevant family medical history…"
                multiline rows={3}
              />
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>Vaccination Records</label>
                <textarea
                  value={profile.vaccinationRecords ?? ''}
                  onChange={(e) => setStr('vaccinationRecords')(e.target.value)}
                  rows={3}
                  placeholder="List vaccines and dates…"
                  className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Current Symptoms</label>
                <CheckboxGrid
                  options={SYMPTOM_OPTIONS}
                  selected={profile.currentSymptoms ?? []}
                  onChange={(v) => setProfile((prev) => ({ ...prev, currentSymptoms: v }))}
                />
              </div>
            </CollapsibleCard>

            <div className="pt-2">
              <button
                type="submit" disabled={saving}
                className="px-6 py-2.5 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 flex items-center gap-2"
                style={{ background: saving ? 'var(--text-secondary)' : 'var(--accent)' }}
              >
                {saving && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {saving ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </form>
        )
      )}

      {activeTab === 'notes' && (
        <div className="max-w-2xl">
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Doctor Notes</h2>
          {notesLoading ? (
            <PageSpinner />
          ) : notesError ? (
            <div className="text-sm text-red-600 py-4">{notesError}</div>
          ) : notes.length === 0 ? (
            <div className="rounded-xl border p-10 text-center" style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
              <svg className="w-10 h-10 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-sm">No doctor notes yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {notes.map((note) => <NoteCard key={note.id} note={note} showType />)}
            </div>
          )}
        </div>
      )}
    </Layout>
  )
}
