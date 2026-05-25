import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useSettings } from '../../contexts/SettingsContext'

export default function ResetPasswordPage() {
  const { clinicName } = useSettings()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const tokenFromUrl = searchParams.get('token') ?? ''
  const emailFromUrl = searchParams.get('email') ?? ''

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [token, setToken] = useState(tokenFromUrl)
  const [email, setEmail] = useState(emailFromUrl)
  const [errors, setErrors] = useState<{ password?: string; token?: string; email?: string }>({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const validate = (): boolean => {
    const e: typeof errors = {}
    if (!email.trim()) e.email = 'Email is required.'
    if (!token.trim()) e.token = 'Reset token is required.'
    if (!newPassword) e.password = 'Password is required.'
    else if (newPassword.length < 8) e.password = 'Password must be at least 8 characters.'
    else if (newPassword !== confirmPassword) e.password = 'Passwords do not match.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    setServerError('')
    try {
      await axios.post('/auth/reset-password', {
        email: email.trim(),
        token: token.trim(),
        newPassword,
      })
      setSuccess(true)
      setTimeout(() => navigate('/login'), 2500)
    } catch (err: unknown) {
      setServerError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Failed to reset password. The link may have expired.'
      )
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors'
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
            Password Reset!
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Your password has been updated. Redirecting to login…
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg-primary)' }}>
      <div className="w-full max-w-md">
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
            Reset Password
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {clinicName}
          </p>
        </div>

        <div
          className="rounded-2xl border shadow-sm p-8"
          style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
        >
          <h2 className="text-lg font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>
            Set New Password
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
            {/* Email */}
            {!emailFromUrl && (
              <div className="mb-4">
                <label htmlFor="rp-email" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Email Address
                </label>
                <input
                  id="rp-email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setErrors((prev) => ({ ...prev, email: undefined })) }}
                  placeholder="your@email.com"
                  className={inputClass}
                  style={inputStyle}
                  disabled={loading}
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>
            )}

            {/* Token */}
            {!tokenFromUrl && (
              <div className="mb-4">
                <label htmlFor="rp-token" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Reset Token
                </label>
                <input
                  id="rp-token"
                  type="text"
                  value={token}
                  onChange={(e) => { setToken(e.target.value); setErrors((prev) => ({ ...prev, token: undefined })) }}
                  placeholder="Paste token from email"
                  className={inputClass}
                  style={inputStyle}
                  disabled={loading}
                />
                {errors.token && <p className="mt-1 text-xs text-red-600">{errors.token}</p>}
              </div>
            )}

            {/* New Password */}
            <div className="mb-4">
              <label htmlFor="rp-password" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                New Password
              </label>
              <input
                id="rp-password"
                type="password"
                value={newPassword}
                onChange={(e) => { setNewPassword(e.target.value); setErrors((prev) => ({ ...prev, password: undefined })) }}
                placeholder="Min. 8 characters"
                className={inputClass}
                style={inputStyle}
                disabled={loading}
                autoComplete="new-password"
              />
            </div>

            {/* Confirm Password */}
            <div className="mb-6">
              <label htmlFor="rp-confirm" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Confirm New Password
              </label>
              <input
                id="rp-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setErrors((prev) => ({ ...prev, password: undefined })) }}
                placeholder="Re-enter new password"
                className={inputClass}
                style={inputStyle}
                disabled={loading}
                autoComplete="new-password"
              />
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              style={{ background: loading ? 'var(--text-secondary)' : 'var(--accent)' }}
            >
              {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {loading ? 'Updating…' : 'Update Password'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--accent)' }}>
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
