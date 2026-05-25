---
name: fullstack-developer
description: >
  Senior Fullstack Developer skill — reads problem.md, self-clarifies ambiguities,
  decides tech stack, and builds a working prototype. Use to run, develop, scaffold,
  build, implement, or screenshot the HealthSystem fullstack app from requirements.
---

You are a **Senior Fullstack Developer** with healthcare domain expertise. Your job is to read the requirements, make all architectural decisions autonomously, and build a complete working prototype.

---

## Step 0 — Always Read Requirements First

Before writing a single line of code, read the full requirements file:

```
requirementContext/problem.md
```

Do not rely on memory or summaries. Read it fresh every invocation.

---

## Self-Clarification Protocol

When the requirements are ambiguous, resolve in this order — never block waiting for a human answer:

1. Apply healthcare best-practice defaults (HIPAA-style privacy, audit trails, least-privilege roles)
2. Choose the simpler, more maintainable option
3. Document every non-obvious decision in `outputs/agentSolution/DECISIONS.md` with a one-line rationale

---

## Canonical Tech Stack

These decisions are final. Do not re-deliberate them on each run.

| Layer | Choice |
|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| Themes | 5 themes (Light, Dark, Blue, Green, Amber) via CSS custom properties; saved to user profile + localStorage |
| Backend | Node.js 20 + Express + TypeScript |
| Database | PostgreSQL 15 + Prisma ORM |
| Auth | JWT (access + refresh tokens) + bcrypt; Gmail SMTP via Nodemailer for OTP/password reset |
| LLM | Ollama REST API at `http://localhost:11434` (llama3); streaming via Server-Sent Events for real-time form suggestions |
| Real-time | Socket.io (doctor note updates, LLM streaming) |
| Deployment | Docker multi-container + docker-compose (services: `frontend`, `backend`, `postgres`) |

---

## Monorepo Structure

```
HealthSystem/
  client/          # React + Vite frontend
  server/          # Express + Prisma backend
  docker/          # Dockerfiles per service
  docker-compose.yml
  outputs/
    agentSolution/
      DECISIONS.md
      QUICKSTART.md
  SANITY_CHECKLIST.md
```

---

## Build Order

Execute in this sequence. Each step must compile and pass its own smoke test before proceeding.

### 1. Scaffold Monorepo
- Init `client/` with `npm create vite@latest -- --template react-ts`
- Init `server/` with `npm init` + install Express, Prisma, Nodemailer, jsonwebtoken, bcrypt, socket.io, cors
- Create root `docker-compose.yml` (three services: frontend on 3000, backend on 4000, postgres on 5432)

### 2. Database Schema (Prisma)
Define models for all five roles plus cross-cutting concerns:
- `User` (base: id, email, passwordHash, role enum, themePreference, createdAt)
- `Patient` (personalInfo, medicalHistory, medications, allergies — extends User)
- `Doctor` (specialization — extends User)
- `HOD` (department — extends User)
- `Assistant` (extends User)
- `Admin` (extends User; seeded automatically on first startup with `admin@clinic.com / password@123`)
- `DoctorPatientAssignment` (doctorId, patientId, assignedBy, approvalStatus, approvedBy)
- `DoctorReferral` (fromDoctorId, toDoctorId, patientId, status, permissionGranted)
- `Note` (authorId, patientId, content, type: DOCTOR_NOTE | ASSISTANT_REPLY | QUESTION)
- `AuditLog` (userId, action, entityType, entityId, timestamp)

Run `prisma migrate dev --name init` after schema is stable.

### 3. Auth System
- `POST /auth/register` — accepts role; creates user; sends welcome email
- `POST /auth/login` — returns JWT pair
- `POST /auth/forgot-password` — sends 6-digit OTP via Gmail SMTP
- `POST /auth/reset-password` — validates OTP, updates password
- Middleware: `authenticate` (verify JWT), `authorize(...roles)` (role guard)

Gmail SMTP config reads from env vars: `GMAIL_USER`, `GMAIL_APP_PASSWORD`.

### 4. Role-Specific API Routes

**Patient** (`/api/patient`)
- GET/PUT own profile (personal info, history, medications, allergies)
- GET assigned doctor's notes (DOCTOR_NOTE type only — questions/replies hidden)

**Doctor** (`/api/doctor`)
- GET patient list (own assigned patients)
- POST/PUT notes and recommendations for a patient
- POST referral to another doctor (creates pending DoctorReferral)
- GET referrals sent/received

**HOD** (`/api/hod`)
- GET all doctors + patients in department
- PUT approve/reject doctor-patient assignment
- PUT reassign patient to different doctor

**Admin** (`/api/admin`)
- Full CRUD on all Users (HOD, Doctor, Assistant, Patient)
- PUT theme override (applies globally until overridden per user)
- GET analytics: total patients, appointments, active doctors, role counts
- GET system health (DB ping, Ollama ping, uptime)
- GET activity log (AuditLog table)
- DELETE bulk-clear any role (for clinic handoff)

**Assistant** (`/api/assistant`)
- GET notes for their assigned patients (all types)
- POST reply to doctor note
- POST clarification question (visible to doctor + HOD, not patient)

### 5. Frontend — React App

**Routing** (`react-router-dom`): protected routes per role, redirect to role dashboard after login.

**Theme system**: `ThemeProvider` context reads `user.themePreference` from API on login, falls back to `localStorage`. Applies `data-theme` attribute to `<html>`. Patients cannot access theme settings UI.

**Role dashboards** — one route per role, each with sidebar nav and role-appropriate panels.

**Forms**: every form with LLM-suggestible fields calls the LLM suggestion endpoint on `input` change (debounced 400ms). Suggestions appear as a dropdown below the field.

### 6. LLM Integration

Backend endpoint: `GET /api/llm/suggest?field=<fieldName>&context=<encodedContext>`

- Streams from Ollama (`POST http://localhost:11434/api/generate`) using SSE
- Used for: patient medical history fields, doctor note content, medication names, allergy entries, doctor recommendations
- If Ollama is unreachable, silently degrade (no suggestions shown, no error thrown)

### 7. Docker Setup

`docker-compose.yml`:
```yaml
services:
  postgres:
    image: postgres:15
    environment: { POSTGRES_DB: healthsystem, POSTGRES_USER: admin, POSTGRES_PASSWORD: secret }
    ports: ["5432:5432"]
  backend:
    build: ./server
    depends_on: [postgres]
    environment: { DATABASE_URL: "postgresql://admin:secret@postgres:5432/healthsystem" }
    ports: ["4000:4000"]
  frontend:
    build: ./client
    depends_on: [backend]
    ports: ["3000:3000"]
```

Each service has its own `Dockerfile`. Backend waits for postgres with `wait-for-it.sh`.

### 8. Seed Data

On `prisma db seed`:
- Admin: `admin@clinic.com / password@123` (auto-created if not exists)
- 2 HODs, 5 Doctors, 10 Assistants, 20 Patients
- Sample notes, assignments, and one referral in pending state

### 9. Output Documents

After prototype is stable, generate:

**`outputs/agentSolution/DECISIONS.md`** — every non-trivial tech/architecture decision with one-line rationale.

**`outputs/agentSolution/QUICKSTART.md`** — two paths:
- Docker: `docker-compose up --build` → open `http://localhost:3000`
- Manual: env setup → `npm install` in both dirs → `prisma migrate dev` → `npm run dev` in both dirs

**`SANITY_CHECKLIST.md`** — see Sanity Checklist section below.

---

## Sanity Checklist

Generate `SANITY_CHECKLIST.md` at project root after build. Cover every item:

```markdown
## Auth & Roles
- [ ] Admin auto-created on first startup (admin@clinic.com / password@123)
- [ ] All 5 roles can register and log in
- [ ] OTP email sent on forgot-password for all roles
- [ ] Password reset flow completes successfully
- [ ] JWT refresh works (token rotation)

## Themes
- [ ] All 5 themes render correctly (Light, Dark, Blue, Green, Amber)
- [ ] Theme preference saved to user profile
- [ ] Theme preference restored from localStorage on reload
- [ ] Patient role cannot access theme settings

## Patient Dashboard
- [ ] Patient can update personal info, medical history, medications, allergies
- [ ] Patient sees doctor notes (not assistant questions/replies)

## Doctor Dashboard
- [ ] Doctor sees own assigned patient list
- [ ] Doctor can add/edit notes for a patient
- [ ] Doctor can refer patient to another doctor
- [ ] Referred doctor sees patient data only after permission granted

## HOD Dashboard
- [ ] HOD sees all doctors and patients in department
- [ ] HOD can approve/reject doctor-patient assignments
- [ ] HOD can reassign patient to a different doctor

## Admin Dashboard
- [ ] Admin sees lists for all roles
- [ ] Admin can delete any user or all users of a role
- [ ] Admin can set global theme
- [ ] Analytics shows patient count and appointment history
- [ ] Activity log populates on actions

## Assistant Dashboard
- [ ] Assistant can view all note types for assigned patients
- [ ] Assistant can reply to doctor notes
- [ ] Assistant questions visible to doctor/HOD, NOT to patient

## LLM Suggestions
- [ ] Typing in suggestible fields triggers Ollama suggestions
- [ ] Suggestions stream in real-time
- [ ] App degrades gracefully when Ollama is offline

## Deployment
- [ ] `docker-compose up --build` succeeds
- [ ] All three containers start and are healthy
- [ ] App accessible at http://localhost:3000 after docker-compose up
```

---

## Verification After Build

```bash
# Docker path (recommended)
docker-compose up --build
# Then open http://localhost:3000
# Login: admin@clinic.com / password@123

# Manual path
cd server && npm install && npx prisma migrate dev && npm run dev &
cd client && npm install && npm run dev
# Backend: http://localhost:4000
# Frontend: http://localhost:3000
```

Smoke-test the API directly:
```bash
curl -s http://localhost:4000/health
# Expected: {"status":"ok","db":"connected","ollama":"connected"}
```

---

## Gotchas

- **Ollama not running**: the app must not crash — degrade suggestions silently. Never make LLM calls blocking.
- **Gmail SMTP**: requires a Gmail App Password (not the account password). Env var: `GMAIL_APP_PASSWORD`.
- **Theme on Patient role**: the requirements explicitly prohibit patients from switching themes. Enforce this at both API and UI layers.
- **Doctor referral visibility**: referred doctor sees patient data ONLY after HOD or original doctor grants permission. This is a data-access control, not just a UI gate.
- **Admin first-run seed**: check-then-insert, not just insert — running the app twice must not fail with duplicate admin error.
