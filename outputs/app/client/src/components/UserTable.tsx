import React from 'react'
import type { User, Role } from '../types'

interface UserTableProps {
  users: User[]
  onEdit?: (u: User) => void
  onDelete?: (id: string) => void
}

const ROLE_BADGE: Record<Role, string> = {
  ADMIN: 'bg-purple-100 text-purple-800',
  HOD: 'bg-indigo-100 text-indigo-800',
  DOCTOR: 'bg-blue-100 text-blue-800',
  ASSISTANT: 'bg-teal-100 text-teal-800',
  PATIENT: 'bg-green-100 text-green-800',
}

export default function UserTable({ users, onEdit, onDelete }: UserTableProps) {
  if (users.length === 0) {
    return (
      <div
        className="text-center py-12 rounded-xl border"
        style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
      >
        <p className="text-sm">No users found.</p>
      </div>
    )
  }

  return (
    <div
      className="rounded-xl border overflow-hidden shadow-sm"
      style={{ borderColor: 'var(--border)' }}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm" role="table">
          <thead>
            <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
              <th
                scope="col"
                className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                Email
              </th>
              <th
                scope="col"
                className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                Role
              </th>
              <th
                scope="col"
                className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                ID
              </th>
              {(onEdit || onDelete) && (
                <th
                  scope="col"
                  className="text-right px-4 py-3 font-semibold text-xs uppercase tracking-wider"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {users.map((user, idx) => (
              <tr
                key={user.id}
                className="transition-colors"
                style={{
                  background: idx % 2 === 0 ? 'var(--card-bg)' : 'var(--bg-secondary)',
                  borderBottom: '1px solid var(--border)',
                }}
                onMouseEnter={(e) => {
                  ;(e.currentTarget as HTMLTableRowElement).style.background = 'var(--bg-secondary)'
                }}
                onMouseLeave={(e) => {
                  ;(e.currentTarget as HTMLTableRowElement).style.background =
                    idx % 2 === 0 ? 'var(--card-bg)' : 'var(--bg-secondary)'
                }}
              >
                <td className="px-4 py-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                  {user.email}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_BADGE[user.role]}`}>
                    {user.role}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {user.id.slice(0, 8)}…
                </td>
                {(onEdit || onDelete) && (
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {onEdit && (
                        <button
                          onClick={() => onEdit(user)}
                          className="px-3 py-1 text-xs font-medium rounded-lg border transition-colors hover:bg-blue-50 focus:outline-none focus-visible:ring-2"
                          style={{
                            borderColor: 'var(--accent)',
                            color: 'var(--accent)',
                          }}
                        >
                          Edit
                        </button>
                      )}
                      {onDelete && (
                        <button
                          onClick={() => onDelete(user.id)}
                          className="px-3 py-1 text-xs font-medium rounded-lg border border-red-400 text-red-600 hover:bg-red-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                        >
                          Deactivate
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
