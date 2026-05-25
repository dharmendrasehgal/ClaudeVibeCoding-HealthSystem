# Quickstart — HealthCare System

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Docker Desktop | 24+ | With Docker Compose v2 |
| Node.js | 20+ | Manual path only |
| PostgreSQL | 15+ | Manual path only |
| Ollama | Latest | Optional — LLM suggestions |

---

## Path A — Docker (Recommended)

### 1. Configure environment
```bash
cd outputs/app
cp .env.example .env
# Edit .env — fill in GMAIL_USER and GMAIL_APP_PASSWORD
# (OTPs will be logged to backend console if left blank in dev)
```

### 2. Start Ollama (optional — for LLM suggestions)
```bash
ollama pull llama3
ollama serve   # runs on http://localhost:11434
```

### 3. Build and start all services
```bash
cd outputs/app
docker-compose up --build
```

First start takes ~3-5 minutes (npm install + TypeScript build + DB migration).

### 4. Open the app
- Frontend: http://localhost:3000
- Backend API: http://localhost:4000
- Backend health: http://localhost:4000/health

### 5. Login with admin credentials
```
Email:    admin@clinic.com
Password: password@123
```

### 6. Stop
```bash
docker-compose down          # keep DB data
docker-compose down -v       # also remove DB volume (fresh start)
```

---

## Path B — Manual (Development)

### 1. Start PostgreSQL
```bash
# macOS (Homebrew)
brew services start postgresql@15

# Linux
sudo service postgresql start

# Windows
# Start via Services panel or pgAdmin
```
Create the database:
```sql
CREATE DATABASE healthsystem;
CREATE USER admin WITH PASSWORD 'secret';
GRANT ALL PRIVILEGES ON DATABASE healthsystem TO admin;
```

### 2. Configure server env
```bash
cd outputs/app/server
cp ../.env.example .env
# Edit .env:
# DATABASE_URL="postgresql://admin:secret@localhost:5432/healthsystem"
# JWT_SECRET="any-long-random-string"
# JWT_REFRESH_SECRET="another-long-random-string"
```

### 3. Install + migrate + seed
```bash
cd outputs/app/server
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

### 4. Start backend
```bash
npm run dev
# Listening on http://localhost:4000
```

### 5. Start frontend (new terminal)
```bash
cd outputs/app/client
npm install
npm run dev
# Listening on http://localhost:5173
```

### 6. Open the app
- Frontend: http://localhost:5173
- Backend: http://localhost:4000

---

## Test Credentials

All seed users use password: **`password@123`**

| Role | Email |
|---|---|
| Admin | admin@clinic.com |
| HOD 1 | hod1@clinic.com |
| HOD 2 | hod2@clinic.com |
| Doctor 1 | doctor1@clinic.com |
| Doctor 2 | doctor2@clinic.com |
| Assistant 1 | assistant1@clinic.com |
| Patient 1 | patient1@clinic.com |

---

## Gmail SMTP Setup (for real OTP emails)

1. Enable 2-Factor Authentication on your Google account
2. Go to https://myaccount.google.com/apppasswords
3. Create an App Password for "Mail"
4. Set in `.env`:
   ```
   GMAIL_USER=your-gmail@gmail.com
   GMAIL_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx
   ```

Without these, OTPs are printed to the backend console — fine for development.

---

## Smoke Tests

```bash
# Health check
curl http://localhost:4000/health

# Login
curl -s -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@clinic.com","password":"password@123"}' | jq .

# Analytics (replace TOKEN)
curl -s http://localhost:4000/api/admin/analytics \
  -H "Authorization: Bearer TOKEN" | jq .
```
