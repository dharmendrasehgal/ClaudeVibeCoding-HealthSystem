# Sanity Checklist — HealthCare System

Run through every item after initial deployment to verify the prototype is fully functional.

---

## Auth & Registration

- [ ] Admin auto-created on first startup (`admin@clinic.com / password@123`)
- [ ] Running startup a second time does NOT create a duplicate admin
- [ ] HOD can register at `/register` with role=HOD
- [ ] Doctor can register with role=DOCTOR
- [ ] Assistant can register with role=ASSISTANT
- [ ] Patient can register with role=PATIENT
- [ ] ADMIN role is NOT selectable in registration form
- [ ] All 5 roles can log in successfully
- [ ] Wrong password returns 401 error message
- [ ] JWT access token expires after 15 minutes
- [ ] Refresh token rotates and issues new access token
- [ ] Logout clears tokens and redirects to login

## Password Reset (OTP)

- [ ] Forgot-password form accepts email and submits
- [ ] OTP logged to backend console (dev) or sent to email (prod)
- [ ] OTP verification step accepts correct 6-digit code
- [ ] Expired OTP (>10 min) is rejected
- [ ] New password can be set after OTP verified
- [ ] Login works with new password

## Themes

- [ ] 5 themes render correctly: Light, Dark, Blue, Green, Amber
- [ ] Theme selector visible in Admin, HOD, Doctor, Assistant dashboards
- [ ] Theme selector is NOT visible in Patient dashboard
- [ ] Selecting a theme changes the app colors immediately
- [ ] Theme choice persists after page reload (localStorage)
- [ ] Admin "Apply to All Staff" updates theme for all non-patient users

## Patient Dashboard

- [ ] Patient can view and edit: name, age, gender
- [ ] Patient can view and edit: medical history, medications, allergies
- [ ] LLM suggestion dropdown appears when typing in medical history field
- [ ] LLM suggestions appear when typing in medications field
- [ ] LLM suggestions appear when typing in allergies field
- [ ] App does not crash when Ollama is offline (no suggestions shown, no error)
- [ ] Save profile button updates data successfully
- [ ] Doctor notes tab shows only DOCTOR_NOTE type entries
- [ ] QUESTION and ASSISTANT_REPLY notes are NOT visible to patient

## Doctor Dashboard

- [ ] Patient list shows only APPROVED-assigned patients
- [ ] Clicking a patient shows their profile info and notes
- [ ] Doctor can add a note for a patient
- [ ] Note content is pre-filled with LLM suggestion when typing
- [ ] Note saved and visible in patient detail immediately
- [ ] Doctor can edit their own note
- [ ] Referral form shows list of all other doctors
- [ ] Doctor can create a referral to another doctor for a patient
- [ ] Referral appears in "sent referrals" list with PENDING status
- [ ] Receiving doctor sees referral in "received referrals" list
- [ ] Receiving doctor can accept referral; status changes to ACCEPTED
- [ ] Accepted referral grants data access: referred doctor can view patient

## HOD Dashboard

- [ ] Doctors tab lists all doctors with profiles
- [ ] Patients tab lists all patients with profiles
- [ ] Pending Assignments tab shows assignments awaiting approval
- [ ] HOD can approve an assignment; status changes to APPROVED
- [ ] HOD can reject an assignment; status changes to REJECTED
- [ ] Approved assignment makes patient appear in doctor's list
- [ ] HOD can reassign a patient to a different doctor
- [ ] Reassigned patient disappears from old doctor's list, appears on new doctor's

## Admin Dashboard

- [ ] Analytics page shows correct patient/doctor/HOD/assistant counts
- [ ] Recent activity section shows last 10 actions
- [ ] Users tab shows HOD list when HOD filter selected
- [ ] Users tab shows Doctor list when Doctor filter selected
- [ ] Users tab shows Patient list when Patient filter selected
- [ ] Admin can deactivate (soft-delete) individual user
- [ ] Bulk clear "Delete All Doctors" requires confirmation and deactivates all doctors
- [ ] Bulk clear does NOT allow deleting all ADMINs (blocked with error)
- [ ] System Health page shows DB: connected (green dot)
- [ ] System Health page shows Ollama status (green if running, orange if offline)
- [ ] Audit Log shows paginated entries with user email, action, timestamp

## Assistant Dashboard

- [ ] Notes feed shows all note types (DOCTOR_NOTE, ASSISTANT_REPLY, QUESTION)
- [ ] Type badge visible on each note card
- [ ] Assistant can reply to a doctor note (creates ASSISTANT_REPLY)
- [ ] Reply appears in feed immediately after submit
- [ ] Assistant can post a clarification question (creates QUESTION)
- [ ] Question visible to doctor/HOD in their note views
- [ ] Patient notes view does NOT show QUESTION or ASSISTANT_REPLY

## Deployment

- [ ] `docker-compose up --build` completes without errors
- [ ] `postgres` container reaches healthy state
- [ ] `backend` container starts and logs "Server running on port 4000"
- [ ] `frontend` container starts nginx successfully
- [ ] App accessible at http://localhost:3000
- [ ] API accessible at http://localhost:4000/health → `{"status":"ok"}`
- [ ] `docker-compose down -v && docker-compose up --build` produces clean fresh database with admin seeded
