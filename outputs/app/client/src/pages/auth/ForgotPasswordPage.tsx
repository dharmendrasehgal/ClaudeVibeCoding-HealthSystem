import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useSettings } from '../../contexts/SettingsContext'

type Step = 'email' | 'otp' | 'reset'

export default function ForgotPasswordPage() {
  const { clinicName } = useSettings()
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('email')

  // Step 1
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState('')

  // Step 2
  const [otp, setOtp] = useState('')
  const [otpError, setOtpError] = useState('')

  // Step 3
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')

  const [loading, setLoading] = useState(false)
  const [serverError, setServerError] = useState('')

  const inputClass =
    'w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors'
  const inputStyle = {
    background: 'var(--bg-secondary)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailError('')
    setServerError('')
    if (!email.trim()) {
      setEmailError('Please enter your email address.')
      return
    }
    setLoading(true)
    try {
      await axios.post('/auth/forgot-password', { email: email.trim() })
      setStep('otp')
    } catch (err: unknown) {
      setServerError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Failed to send OTP. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setOtpError('')
    setServerError('')
    if (!otp.trim()) {
      setOtpError('Please enter the OTP.')
      return
    }
    setLoading(true)
    try {
      await axios.post('/auth/verify-otp', { email: email.trim(), otp: otp.trim() })
      setStep('reset')
    } catch (err: unknown) {
      setServerError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Invalid OTP. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError('')
    setServerError('')
    if (!newPassword) {
      setPasswordError('Password is required.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      await axios.post('/auth/reset-password', {
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      })
      navigate('/login')
    } catch (err: unknown) {
      setServerError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Failed to reset password. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const stepLabels: Record<Step, string> = {
    email: 'Enter your email',
    otp: 'Verify OTP',
    reset: 'Set new password',
  }

  const stepNumbers: Record<Step, number> = { email: 1, otp: 2, reset: 3 }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg-primary)' }}>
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
            Password Recovery
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {clinicName}
          </p>
        </div>

        <div
          className="rounded-2xl border shadow-sm p-8"
          style={{ background: 'var(--card-bg)', borderColor: 'var(--border)' }}
        >
          {/* Step indicator */}
          <div className="flex items-center justify-between mb-6">
            {(['email', 'otp', 'reset'] as Step[]).map((s, idx) => (
              <React.Fragment key={s}>
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                      stepNumbers[step] >= idx + 1 ? 'text-white' : 'text-gray-400'
                    }`}
                    style={{
                      background: stepNumbers[step] >= idx + 1 ? 'var(--accent)' : 'var(--bg-secondary)',
                    }}
                  >
                    {stepNumbers[step] > idx + 1 ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      idx + 1
                    )}
                  </div>
                  <span className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {stepLabels[s]}
                  </span>
                </div>
                {idx < 2 && (
                  <div
                    className="flex-1 h-0.5 mx-2"
                    style={{ background: stepNumbers[step] > idx + 1 ? 'var(--accent)' : 'var(--border)' }}
                  />
                )}
              </React.Fragment>
            ))}
          </div>

          {serverError && (
            <div
              className="mb-4 px-4 py-3 rounded-lg border text-sm"
              role="alert"
              style={{ background: '#fef2f2', borderColor: '#fca5a5', color: '#dc2626' }}
            >
              {serverError}
            </div>
          )}

          {/* Step 1: Email */}
          {step === 'email' && (
            <form onSubmit={handleEmailSubmit} noValidate>
              <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                Enter the email address associated with your account. We'll send you a one-time passcode.
              </p>
              <div className="mb-6">
                <label htmlFor="fp-email" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Email Address
                </label>
                <input
                  id="fp-email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setEmailError('') }}
                  placeholder="your@email.com"
                  className={inputClass}
                  style={inputStyle}
                  disabled={loading}
                  autoComplete="email"
                />
                {emailError && <p className="mt-1 text-xs text-red-600">{emailError}</p>}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                style={{ background: loading ? 'var(--text-secondary)' : 'var(--accent)' }}
              >
                {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {loading ? 'Sending…' : 'Send OTP'}
              </button>
            </form>
          )}

          {/* Step 2: OTP */}
          {step === 'otp' && (
            <form onSubmit={handleOtpSubmit} noValidate>
              <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                We sent a one-time passcode to <strong>{email}</strong>. Enter it below.
              </p>
              <div className="mb-6">
                <label htmlFor="otp" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  One-Time Passcode
                </label>
                <input
                  id="otp"
                  type="text"
                  value={otp}
                  onChange={(e) => { setOtp(e.target.value); setOtpError('') }}
                  placeholder="Enter OTP"
                  className={inputClass}
                  style={inputStyle}
                  disabled={loading}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                />
                {otpError && <p className="mt-1 text-xs text-red-600">{otpError}</p>}
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('email')}
                  className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold border transition-colors focus:outline-none"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-primary)', background: 'transparent' }}
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  style={{ background: loading ? 'var(--text-secondary)' : 'var(--accent)' }}
                >
                  {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  {loading ? 'Verifying…' : 'Verify OTP'}
                </button>
              </div>
            </form>
          )}

          {/* Step 3: New Password */}
          {step === 'reset' && (
            <form onSubmit={handleResetSubmit} noValidate>
              <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                Create a new password for your account.
              </p>
              <div className="mb-4">
                <label htmlFor="new-password" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  New Password
                </label>
                <input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => { setNewPassword(e.target.value); setPasswordError('') }}
                  placeholder="Min. 8 characters"
                  className={inputClass}
                  style={inputStyle}
                  disabled={loading}
                  autoComplete="new-password"
                />
              </div>
              <div className="mb-6">
                <label htmlFor="confirm-new-password" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setPasswordError('') }}
                  placeholder="Re-enter new password"
                  className={inputClass}
                  style={inputStyle}
                  disabled={loading}
                  autoComplete="new-password"
                />
                {passwordError && <p className="mt-1 text-xs text-red-600">{passwordError}</p>}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                style={{ background: loading ? 'var(--text-secondary)' : 'var(--accent)' }}
              >
                {loading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {loading ? 'Resetting…' : 'Reset Password'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Remembered your password?{' '}
            <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--accent)' }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
