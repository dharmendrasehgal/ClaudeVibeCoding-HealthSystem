import React from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import type { Role } from '../types'

// Auth pages
import LoginPage from '../pages/auth/LoginPage'
import RegisterPage from '../pages/auth/RegisterPage'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage'

// Dashboard pages
import AdminDashboard from '../pages/dashboard/AdminDashboard'
import HODDashboard from '../pages/dashboard/HODDashboard'
import DoctorDashboard from '../pages/dashboard/DoctorDashboard'
import AssistantDashboard from '../pages/dashboard/AssistantDashboard'
import PatientDashboard from '../pages/dashboard/PatientDashboard'

// 404 page
import NotFoundPage from '../pages/NotFoundPage'

const ROLE_DASHBOARDS: Record<Role, string> = {
  ADMIN: '/dashboard/admin',
  HOD: '/dashboard/hod',
  DOCTOR: '/dashboard/doctor',
  ASSISTANT: '/dashboard/assistant',
  PATIENT: '/dashboard/patient',
}

function ProtectedRoute({ requiredRole }: { requiredRole: Role }) {
  const { isAuthenticated, user, initializing } = useAuth()

  // Wait for localStorage restore before making auth decisions
  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-primary)' }}>
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (user && user.role !== requiredRole) {
    const correctDash = ROLE_DASHBOARDS[user.role]
    return <Navigate to={correctDash} replace />
  }

  return <Outlet />
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/login" replace />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/reset-password',
    element: <ResetPasswordPage />,
  },
  {
    element: <ProtectedRoute requiredRole="ADMIN" />,
    children: [{ path: '/dashboard/admin', element: <AdminDashboard /> }],
  },
  {
    element: <ProtectedRoute requiredRole="HOD" />,
    children: [{ path: '/dashboard/hod', element: <HODDashboard /> }],
  },
  {
    element: <ProtectedRoute requiredRole="DOCTOR" />,
    children: [{ path: '/dashboard/doctor', element: <DoctorDashboard /> }],
  },
  {
    element: <ProtectedRoute requiredRole="ASSISTANT" />,
    children: [{ path: '/dashboard/assistant', element: <AssistantDashboard /> }],
  },
  {
    element: <ProtectedRoute requiredRole="PATIENT" />,
    children: [{ path: '/dashboard/patient', element: <PatientDashboard /> }],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
