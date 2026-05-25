export type Role = 'ADMIN' | 'HOD' | 'DOCTOR' | 'ASSISTANT' | 'PATIENT'

export interface User {
  id: string
  email: string
  role: Role
  themePreference: string
  phone?: string
}

export interface PatientProfile {
  id: string
  userId: string
  name: string
  age: number
  gender: string
  medicalHistory: string
  medications: string
  allergies: string
  // Extended clinical fields
  bloodType?: string
  heightCm?: number
  weightKg?: number
  systolicBp?: number
  diastolicBp?: number
  heartRate?: number
  primaryComplaint?: string
  emergencyContactName?: string
  emergencyContactPhone?: string
  insuranceId?: string
  chronicConditions?: string[]
  surgicalHistory?: string
  familyHistory?: string
  smokingStatus?: string
  alcoholConsumption?: string
  vaccinationRecords?: string
  currentSymptoms?: string[]
}

export interface DoctorProfile {
  id: string
  userId: string
  name: string
  specialization: string
  department: string
}

export interface Note {
  id: string
  authorId?: string
  patientId: string
  content: string
  type: 'DOCTOR_NOTE' | 'ASSISTANT_REPLY' | 'QUESTION' | 'DOCTOR_REPLY'
  parentId?: string
  createdAt: string
  updatedAt?: string
  authorEmail?: string
  authorRole?: string
  author?: {
    email: string
  }
}

export interface Assignment {
  id: string
  doctorId: string
  patientId: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  doctor?: {
    email: string
    doctorProfile: DoctorProfile
  }
  patient?: {
    email: string
    patientProfile: PatientProfile
  }
}

export interface Referral {
  id: string
  fromDoctorId: string
  toDoctorId: string
  patientId: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED'
  permissionGranted: boolean
  notes: string
  fromDoctorEmail?: string
  toDoctorEmail?: string
  patientEmail?: string
  patientProfile?: PatientProfile
  createdAt?: string
}

export interface AuditEntry {
  id: string
  action: string
  entityType: string
  entityId: string
  timestamp: string
  user: {
    email: string
  }
}

export interface Analytics {
  totalPatients: number
  totalDoctors: number
  totalHODs: number
  totalAssistants: number
  totalAssignments: number
  totalNotes: number
  recentActivity: AuditEntry[]
}

export interface Settings {
  clinic_name: string
}
