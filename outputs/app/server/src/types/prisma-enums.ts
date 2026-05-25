export enum Role {
  ADMIN = 'ADMIN',
  HOD = 'HOD',
  DOCTOR = 'DOCTOR',
  ASSISTANT = 'ASSISTANT',
  PATIENT = 'PATIENT',
}

export enum AssignmentStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum ReferralStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}

export enum NoteType {
  DOCTOR_NOTE = 'DOCTOR_NOTE',
  ASSISTANT_REPLY = 'ASSISTANT_REPLY',
  QUESTION = 'QUESTION',
}
