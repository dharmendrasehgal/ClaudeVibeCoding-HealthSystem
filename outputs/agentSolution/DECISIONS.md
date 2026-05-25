# Architecture Decisions — HealthCare System

## Tech Stack

| Decision | Choice | Rationale |
|---|---|---|
| Frontend framework | React 18 + Vite | Fastest dev experience; Vite proxy eliminates CORS in dev |
| Styling | Tailwind CSS | Utility-first; CSS custom properties handle 5-theme switching without runtime JS |
| Backend framework | Express + TypeScript | Minimal, well-understood, easy to layer auth/middleware |
| ORM | Prisma | Type-safe queries; migration tooling; seed support |
| Database | PostgreSQL 15 | Relational integrity required (assignments, referrals, notes); JSONB available for metadata |
| Auth tokens | JWT (access 15m + refresh 7d) | Stateless auth; short-lived access tokens limit exposure on token theft |
| Password hashing | bcryptjs | Battle-tested; salt rounds = 12 |
| Email | Nodemailer + Gmail SMTP | Zero-infrastructure; user supplies App Password; dev mode logs OTP to console |
| LLM | Ollama REST (llama3) | Runs locally at port 11434 per requirements; no cloud dependency or cost |
| LLM delivery | Server-Sent Events (SSE) | One-way streaming from server to client; lighter than WebSocket for unidirectional stream |
| Real-time notes | Socket.io | Bidirectional for note updates; rooms per patient (`patient:<id>`) |
| Deployment | Docker multi-container | Isolated services; postgres data persisted via named volume |

---

## Role Access Model

| Feature | PATIENT | ASSISTANT | DOCTOR | HOD | ADMIN |
|---|---|---|---|---|---|
| View own profile | ✓ | — | — | — | — |
| View doctor notes | ✓ (DOCTOR_NOTE only) | ✓ (all types) | ✓ | ✓ | ✓ |
| Write notes | — | REPLY + QUESTION | DOCTOR_NOTE | — | — |
| Change theme | — | ✓ | ✓ | ✓ | ✓ (+ global) |
| Assign patients | — | — | self-assign (PENDING) | approve/reject/reassign | full CRUD |
| Referrals | — | — | create/accept | — | — |
| Delete users | — | — | — | — | ✓ |

---

## Non-Obvious Decisions

- **Patient cannot see QUESTION/ASSISTANT_REPLY notes** — enforced at API layer (`type = DOCTOR_NOTE` filter in patient route), not just UI.
- **Admin auto-seed on startup** — `src/index.ts` calls upsert for `admin@clinic.com` before first request; idempotent.
- **Referral visibility** — referred doctor gets read access to patient only when `permissionGranted = true` on the DoctorReferral record. Checked in `GET /api/doctor/patients/:id`.
- **Bulk-clear skip admin** — `DELETE /api/admin/users/bulk?role=ADMIN` is rejected with 400. Prevents accidental lockout.
- **Theme for patients** — ThemeContext exposes `setTheme` only when `user.role !== 'PATIENT'`; sidebar hides ThemeSelector for patients; backend ignores `themePreference` updates from patient role.
- **Ollama offline** — LLM route catches all errors and sends an empty SSE frame then closes. The frontend `LLMSuggestInput` treats an empty/error stream as "no suggestions" — no error toast, no crash.
- **HOD reassign** — creates a new APPROVED assignment directly (bypasses PENDING approval) because HOD has authority. Old APPROVED assignment is soft-replaced.
- **Seed idempotency** — all seed entities guarded with `findUnique` checks before `create`. Running `db:seed` twice is safe.
