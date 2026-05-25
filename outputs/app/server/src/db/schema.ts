import {
  pgTable,
  text,
  boolean,
  integer,
  timestamp,
  json,
  pgEnum,
  unique,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ── Enums ─────────────────────────────────────────────────────────────────────

export const roleEnum = pgEnum('role', [
  'ADMIN',
  'HOD',
  'DOCTOR',
  'ASSISTANT',
  'PATIENT',
]);

export const assignmentStatusEnum = pgEnum('assignment_status', [
  'PENDING',
  'APPROVED',
  'REJECTED',
]);

export const referralStatusEnum = pgEnum('referral_status', [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
]);

export const noteTypeEnum = pgEnum('note_type', [
  'DOCTOR_NOTE',
  'ASSISTANT_REPLY',
  'QUESTION',
  'DOCTOR_REPLY',
]);

// ── Tables ────────────────────────────────────────────────────────────────────

export const users = pgTable('users', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').notNull(),
  phone: text('phone'),
  themePreference: text('theme_preference').notNull().default('light'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const patientProfiles = pgTable('patient_profiles', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull().default(''),
  age: integer('age'),
  gender: text('gender').notNull().default(''),
  bloodType: text('blood_type').notNull().default(''),
  heightCm: integer('height_cm').notNull().default(0),
  weightKg: integer('weight_kg').notNull().default(0),
  systolicBp: integer('systolic_bp').notNull().default(0),
  diastolicBp: integer('diastolic_bp').notNull().default(0),
  heartRate: integer('heart_rate').notNull().default(0),
  primaryComplaint: text('primary_complaint').notNull().default(''),
  emergencyContactName: text('emergency_contact_name').notNull().default(''),
  emergencyContactPhone: text('emergency_contact_phone').notNull().default(''),
  insuranceId: text('insurance_id').notNull().default(''),
  chronicConditions: json('chronic_conditions').notNull().default([]),
  surgicalHistory: text('surgical_history').notNull().default(''),
  familyHistory: text('family_history').notNull().default(''),
  smokingStatus: text('smoking_status').notNull().default('Never'),
  alcoholConsumption: text('alcohol_consumption').notNull().default('Never'),
  vaccinationRecords: text('vaccination_records').notNull().default(''),
  currentSymptoms: json('current_symptoms').notNull().default([]),
  medicalHistory: text('medical_history').notNull().default(''),
  medications: text('medications').notNull().default(''),
  allergies: text('allergies').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const doctorProfiles = pgTable('doctor_profiles', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull().default(''),
  specialization: text('specialization').notNull().default(''),
  department: text('department').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const hodProfiles = pgTable('hod_profiles', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull().default(''),
  department: text('department').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const doctorPatientAssignments = pgTable(
  'doctor_patient_assignments',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    doctorId: text('doctor_id')
      .notNull()
      .references(() => users.id),
    patientId: text('patient_id')
      .notNull()
      .references(() => users.id),
    assignedById: text('assigned_by_id')
      .notNull()
      .references(() => users.id),
    approverId: text('approver_id').references(() => users.id),
    status: assignmentStatusEnum('status').notNull().default('PENDING'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => ({
    doctorPatientUnique: unique().on(t.doctorId, t.patientId),
  }),
);

export const doctorReferrals = pgTable('doctor_referrals', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  fromDoctorId: text('from_doctor_id')
    .notNull()
    .references(() => users.id),
  toDoctorId: text('to_doctor_id')
    .notNull()
    .references(() => users.id),
  patientId: text('patient_id')
    .notNull()
    .references(() => users.id),
  status: referralStatusEnum('status').notNull().default('PENDING'),
  permissionGranted: boolean('permission_granted').notNull().default(false),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const notes = pgTable('notes', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  authorId: text('author_id')
    .notNull()
    .references(() => users.id),
  patientId: text('patient_id')
    .notNull()
    .references(() => users.id),
  content: text('content').notNull(),
  type: noteTypeEnum('type').notNull(),
  parentId: text('parent_id').references((): any => notes.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  metadata: json('metadata'),
  timestamp: timestamp('timestamp').notNull().defaultNow(),
});

export const otpCodes = pgTable('otp_codes', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  used: boolean('used').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull().default(''),
});

// ── Relations (for db.query API) ──────────────────────────────────────────────

export const usersRelations = relations(users, ({ one }) => ({
  patientProfile: one(patientProfiles, {
    fields: [users.id],
    references: [patientProfiles.userId],
  }),
  doctorProfile: one(doctorProfiles, {
    fields: [users.id],
    references: [doctorProfiles.userId],
  }),
  hodProfile: one(hodProfiles, {
    fields: [users.id],
    references: [hodProfiles.userId],
  }),
}));

export const patientProfilesRelations = relations(patientProfiles, ({ one }) => ({
  user: one(users, { fields: [patientProfiles.userId], references: [users.id] }),
}));

export const doctorProfilesRelations = relations(doctorProfiles, ({ one }) => ({
  user: one(users, { fields: [doctorProfiles.userId], references: [users.id] }),
}));

export const hodProfilesRelations = relations(hodProfiles, ({ one }) => ({
  user: one(users, { fields: [hodProfiles.userId], references: [users.id] }),
}));

// ── Inferred types ────────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type PatientProfile = typeof patientProfiles.$inferSelect;
export type DoctorProfile = typeof doctorProfiles.$inferSelect;
export type HODProfile = typeof hodProfiles.$inferSelect;
export type DoctorPatientAssignment = typeof doctorPatientAssignments.$inferSelect;
export type DoctorReferral = typeof doctorReferrals.$inferSelect;
export type Note = typeof notes.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type OTPCode = typeof otpCodes.$inferSelect;
export type Setting = typeof settings.$inferSelect;
