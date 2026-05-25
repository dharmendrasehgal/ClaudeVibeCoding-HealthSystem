import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useSettings } from '../../contexts/SettingsContext'
import type { Role } from '../../types'

type RegisterRole = Exclude<Role, 'ADMIN'>

const ROLES: { value: RegisterRole; label: string }[] = [
  { value: 'HOD', label: 'Head of Department' },
  { value: 'DOCTOR', label: 'Doctor' },
  { value: 'ASSISTANT', label: 'Medical Assistant' },
  { value: 'PATIENT', label: 'Patient' },
]

interface FormState {
  email: string
  password: string
  confirmPassword: string
  role: RegisterRole
  name: string
  phone: string
}

interface FieldErrors {
  email?: string
  password?: string
  confirmPassword?: string
  name?: string
}

export default function RegisterPage() {
  const { clinicName } = useSettings()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>({
    email: '',
    password: '',
    confirmPassword: '',
    role: 'PATIENT',
    name: '',
    phone: '',
  })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const update = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }))
    setServerError('')
  }

  const validate = (): boolean => {
    const errors: FieldErrors = {}
    if (!form.name.trim()) errors.name = 'Full name is required.'
    if (!form.email.trim()) {
      errors.email = 'Email is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errors.email = 'Please enter a valid email address.'
    }
    if (!form.password) {
      errors.password = 'Password is required.'
    } else if (form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.'
    }
    if (!form.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.'
    } else if (form.password !== form.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    setServerError('')
    try {
      await axios.post('/auth/register', {
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        name: form.name.trim(),
        ...(form.phone.trim() && { phone: form.phone.trim() }),
      })
      setSuccess(true)
      setTimeout(() => navigate('/login'), 2000)
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Registration failed. Please try again.'
      setServerError(message)
    } finally {
      setLoading(false)
    }
  }

  const inputClass = `
    w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors
  `.trim()

  const inputStyle = {
    background: 'var(--bg-secondary)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg-primary)' }}>
        <div
          className="rounded-2xl border shadow-sm p-10 text-center max-w-sm w-full"
          style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
        >
          <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            Account Created!
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Your account has been created. Redirecting to login…
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{ background: 'var(--bg-primary)' }}>
      <div className="w-full max-w-md">
        {/* Branding */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'var(--accent)' }}
          >
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
            {clinicName}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Create your healthcare account
          </p>
        </div>

        <div
          className="rounded-2xl border shadow-sm p-8"
          style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
        >
          <h2 className="text-lg font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>
            Create Account
          </h2>

          {serverError && (
            <div
              className="mb-4 px-4 py-3 rounded-lg border text-sm"
              role="alert"
              style={{ background: '#fef2f2', borderColor: '#fca5a5', color: '#dc2626' }}
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {/* Full Name */}
            <div className="mb-4">
              <label htmlFor="name" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Full Name
              </label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={update('name')}
                placeholder="Dr. Jane Smith"
                className={inputClass}
                style={inputStyle}
                disabled={loading}
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
            </div>

            {/* Email */}
            <div className="mb-4">
              <label htmlFor="reg-email" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={update('email')}
                placeholder="jane@hospital.com"
                className={inputClass}
                style={inputStyle}
                disabled={loading}
              />
              {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
            </div>

            {/* Role */}
            <div className="mb-4">
              <label htmlFor="role" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Role
              </label>
              <select
                id="role"
                value={form.role}
                onChange={update('role')}
                className={inputClass}
                style={inputStyle}
                disabled={loading}
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Phone */}
            <div className="mb-4">
              <label htmlFor="phone" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Mobile Number <span className="font-normal text-xs" style={{ color: 'var(--text-secondary)' }}>(optional)</span>
              </label>
              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={update('phone')}
                placeholder="+1 (555) 000-0000"
                className={inputClass}
                style={inputStyle}
                disabled={loading}
              />
            </div>

            {/* Password */}
            <div className="mb-4">
              <label htmlFor="reg-password" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={update('password')}
                placeholder="Min. 8 characters"
                className={inputClass}
                style={inputStyle}
                disabled={loading}
              />
              {fieldErrors.password && <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>}
            </div>

            {/* Confirm Password */}
            <div className="mb-6">
              <label htmlFor="confirmPassword" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={update('confirmPassword')}
                placeholder="Re-enter your password"
                className={inputClass}
                style={inputStyle}
                disabled={loading}
              />
              {fieldErrors.confirmPassword && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmPassword}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none focus-visible:ring-2 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              style={{ background: loading ? 'var(--text-secondary)' : 'var(--accent)' }}
            >
              {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {loading ? 'Creating Account…' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Already have an account?{' '}
            <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--accent)' }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
