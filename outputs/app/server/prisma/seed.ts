import { PrismaClient, Role, AssignmentStatus, NoteType, ReferralStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password@123', 12);

  // ── Admin ──────────────────────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: 'admin@clinic.com' },
    update: {},
    create: {
      email: 'admin@clinic.com',
      passwordHash,
      role: Role.ADMIN,
    },
  });

  // ── HODs ──────────────────────────────────────────────────────────────────
  const hodData = [
    { email: 'hod1@clinic.com', name: 'Dr. Sarah Mitchell', department: 'Cardiology' },
    { email: 'hod2@clinic.com', name: 'Dr. James Patel', department: 'Neurology' },
  ];

  const hods: { id: string }[] = [];
  for (const h of hodData) {
    const existing = await prisma.user.findUnique({ where: { email: h.email } });
    if (!existing) {
      const user = await prisma.user.create({
        data: {
          email: h.email,
          passwordHash,
          role: Role.HOD,
          hodProfile: {
            create: { name: h.name, department: h.department },
          },
        },
      });
      hods.push(user);
    } else {
      hods.push(existing);
    }
  }

  // ── Doctors ───────────────────────────────────────────────────────────────
  const doctorData = [
    { email: 'doctor1@clinic.com', name: 'Dr. Emily Chen', specialization: 'Cardiologist', department: 'Cardiology' },
    { email: 'doctor2@clinic.com', name: 'Dr. Robert Singh', specialization: 'Neurologist', department: 'Neurology' },
    { email: 'doctor3@clinic.com', name: 'Dr. Laura Kim', specialization: 'Pediatrician', department: 'Pediatrics' },
    { email: 'doctor4@clinic.com', name: 'Dr. Mark Evans', specialization: 'Orthopedic Surgeon', department: 'Orthopedics' },
    { email: 'doctor5@clinic.com', name: 'Dr. Priya Nair', specialization: 'Dermatologist', department: 'Dermatology' },
  ];

  const doctors: { id: string }[] = [];
  for (const d of doctorData) {
    const existing = await prisma.user.findUnique({ where: { email: d.email } });
    if (!existing) {
      const user = await prisma.user.create({
        data: {
          email: d.email,
          passwordHash,
          role: Role.DOCTOR,
          doctorProfile: {
            create: { name: d.name, specialization: d.specialization, department: d.department },
          },
        },
      });
      doctors.push(user);
    } else {
      doctors.push(existing);
    }
  }

  // ── Assistants ────────────────────────────────────────────────────────────
  const assistantEmails = Array.from({ length: 10 }, (_, i) => `assistant${i + 1}@clinic.com`);
  for (let i = 0; i < assistantEmails.length; i++) {
    const email = assistantEmails[i];
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) {
      await prisma.user.create({
        data: {
          email,
          passwordHash,
          role: Role.ASSISTANT,
        },
      });
    }
  }

  // ── Patients ──────────────────────────────────────────────────────────────
  const patientData = [
    { email: 'patient1@clinic.com', name: 'Alice Johnson', age: 34, gender: 'Female', medicalHistory: 'Hypertension', medications: 'Lisinopril 10mg', allergies: 'Penicillin' },
    { email: 'patient2@clinic.com', name: 'Bob Williams', age: 52, gender: 'Male', medicalHistory: 'Type 2 Diabetes', medications: 'Metformin 500mg', allergies: 'None' },
    { email: 'patient3@clinic.com', name: 'Carol Davis', age: 29, gender: 'Female', medicalHistory: 'Asthma', medications: 'Albuterol inhaler', allergies: 'Aspirin' },
    { email: 'patient4@clinic.com', name: 'David Martinez', age: 67, gender: 'Male', medicalHistory: 'Coronary Artery Disease', medications: 'Atorvastatin 40mg, Aspirin 81mg', allergies: 'Sulfa drugs' },
    { email: 'patient5@clinic.com', name: 'Eva Thompson', age: 45, gender: 'Female', medicalHistory: 'Migraines', medications: 'Sumatriptan 50mg', allergies: 'None' },
    { email: 'patient6@clinic.com', name: 'Frank Garcia', age: 38, gender: 'Male', medicalHistory: 'Lower back pain', medications: 'Ibuprofen 400mg', allergies: 'Codeine' },
    { email: 'patient7@clinic.com', name: 'Grace Lee', age: 61, gender: 'Female', medicalHistory: 'Osteoarthritis', medications: 'Celecoxib 200mg', allergies: 'None' },
    { email: 'patient8@clinic.com', name: 'Henry Brown', age: 23, gender: 'Male', medicalHistory: 'Eczema', medications: 'Hydrocortisone cream', allergies: 'Latex' },
    { email: 'patient9@clinic.com', name: 'Iris Wilson', age: 55, gender: 'Female', medicalHistory: 'Hypothyroidism', medications: 'Levothyroxine 50mcg', allergies: 'None' },
    { email: 'patient10@clinic.com', name: 'Jack Anderson', age: 42, gender: 'Male', medicalHistory: 'GERD', medications: 'Omeprazole 20mg', allergies: 'None' },
    { email: 'patient11@clinic.com', name: 'Karen Thomas', age: 31, gender: 'Female', medicalHistory: 'Anxiety disorder', medications: 'Sertraline 50mg', allergies: 'None' },
    { email: 'patient12@clinic.com', name: 'Leo Jackson', age: 48, gender: 'Male', medicalHistory: 'Hypertension, High cholesterol', medications: 'Amlodipine 5mg, Rosuvastatin 10mg', allergies: 'Penicillin' },
    { email: 'patient13@clinic.com', name: 'Mia White', age: 27, gender: 'Female', medicalHistory: 'None', medications: 'None', allergies: 'None' },
    { email: 'patient14@clinic.com', name: 'Nathan Harris', age: 73, gender: 'Male', medicalHistory: 'Atrial Fibrillation', medications: 'Warfarin 5mg', allergies: 'None' },
    { email: 'patient15@clinic.com', name: 'Olivia Martin', age: 36, gender: 'Female', medicalHistory: 'Polycystic ovary syndrome', medications: 'Metformin 1000mg', allergies: 'None' },
    { email: 'patient16@clinic.com', name: 'Paul Thompson', age: 59, gender: 'Male', medicalHistory: 'Chronic kidney disease stage 2', medications: 'Losartan 50mg', allergies: 'NSAIDs' },
    { email: 'patient17@clinic.com', name: 'Quinn Moore', age: 44, gender: 'Female', medicalHistory: 'Depression', medications: 'Escitalopram 10mg', allergies: 'None' },
    { email: 'patient18@clinic.com', name: 'Ryan Taylor', age: 19, gender: 'Male', medicalHistory: 'Acne vulgaris', medications: 'Doxycycline 100mg', allergies: 'None' },
    { email: 'patient19@clinic.com', name: 'Sofia Clark', age: 50, gender: 'Female', medicalHistory: 'Breast cancer, remission', medications: 'Tamoxifen 20mg', allergies: 'Sulfa drugs' },
    { email: 'patient20@clinic.com', name: 'Tyler Lewis', age: 33, gender: 'Male', medicalHistory: 'Irritable bowel syndrome', medications: 'Mebeverine 135mg', allergies: 'None' },
  ];

  const patients: { id: string }[] = [];
  for (const p of patientData) {
    const existing = await prisma.user.findUnique({ where: { email: p.email } });
    if (!existing) {
      const user = await prisma.user.create({
        data: {
          email: p.email,
          passwordHash,
          role: Role.PATIENT,
          patientProfile: {
            create: {
              name: p.name,
              age: p.age,
              gender: p.gender,
              medicalHistory: p.medicalHistory,
              medications: p.medications,
              allergies: p.allergies,
            },
          },
        },
      });
      patients.push(user);
    } else {
      patients.push(existing);
    }
  }

  // ── DoctorPatientAssignments — 10 APPROVED ────────────────────────────────
  const approvedPairs = [
    { doctorIdx: 0, patientIdx: 0 },
    { doctorIdx: 0, patientIdx: 1 },
    { doctorIdx: 1, patientIdx: 2 },
    { doctorIdx: 1, patientIdx: 3 },
    { doctorIdx: 2, patientIdx: 4 },
    { doctorIdx: 2, patientIdx: 5 },
    { doctorIdx: 3, patientIdx: 6 },
    { doctorIdx: 3, patientIdx: 7 },
    { doctorIdx: 4, patientIdx: 8 },
    { doctorIdx: 4, patientIdx: 9 },
  ];

  for (const pair of approvedPairs) {
    const doctorId = doctors[pair.doctorIdx].id;
    const patientId = patients[pair.patientIdx].id;
    const existing = await prisma.doctorPatientAssignment.findUnique({
      where: { doctorId_patientId: { doctorId, patientId } },
    });
    if (!existing) {
      await prisma.doctorPatientAssignment.create({
        data: {
          doctorId,
          patientId,
          assignedById: admin.id,
          approverId: hods[0].id,
          status: AssignmentStatus.APPROVED,
        },
      });
    }
  }

  // ── DoctorPatientAssignments — 5 PENDING ─────────────────────────────────
  const pendingPairs = [
    { doctorIdx: 0, patientIdx: 10 },
    { doctorIdx: 1, patientIdx: 11 },
    { doctorIdx: 2, patientIdx: 12 },
    { doctorIdx: 3, patientIdx: 13 },
    { doctorIdx: 4, patientIdx: 14 },
  ];

  for (const pair of pendingPairs) {
    const doctorId = doctors[pair.doctorIdx].id;
    const patientId = patients[pair.patientIdx].id;
    const existing = await prisma.doctorPatientAssignment.findUnique({
      where: { doctorId_patientId: { doctorId, patientId } },
    });
    if (!existing) {
      await prisma.doctorPatientAssignment.create({
        data: {
          doctorId,
          patientId,
          assignedById: admin.id,
          status: AssignmentStatus.PENDING,
        },
      });
    }
  }

  // ── Notes ─────────────────────────────────────────────────────────────────
  const existingNotes = await prisma.note.findMany({
    where: { authorId: doctors[0].id },
  });

  if (existingNotes.length === 0) {
    // 3 Doctor Notes
    const note1 = await prisma.note.create({
      data: {
        authorId: doctors[0].id,
        patientId: patients[0].id,
        content: 'Patient presents with elevated blood pressure (148/92 mmHg). Reviewed current Lisinopril dosage. Recommend increasing to 20mg daily. Follow-up in 4 weeks.',
        type: NoteType.DOCTOR_NOTE,
      },
    });

    const note2 = await prisma.note.create({
      data: {
        authorId: doctors[0].id,
        patientId: patients[1].id,
        content: 'HbA1c levels at 7.8%, slightly above target. Discussed dietary changes and increased physical activity. Continue current Metformin dosage. Schedule lab work in 3 months.',
        type: NoteType.DOCTOR_NOTE,
      },
    });

    await prisma.note.create({
      data: {
        authorId: doctors[1].id,
        patientId: patients[2].id,
        content: 'Patient reports 3 migraine episodes in the past month, each lasting 4-6 hours. Current Sumatriptan appears effective for acute relief. Consider preventive therapy if frequency increases.',
        type: NoteType.DOCTOR_NOTE,
      },
    });

    // 2 Assistant Replies
    await prisma.note.create({
      data: {
        authorId: (await prisma.user.findFirstOrThrow({ where: { role: Role.ASSISTANT } })).id,
        patientId: patients[0].id,
        content: 'Patient called to confirm appointment for follow-up. Reminded about fasting blood work required before the visit. Patient confirmed receipt of instructions.',
        type: NoteType.ASSISTANT_REPLY,
      },
    });

    await prisma.note.create({
      data: {
        authorId: (await prisma.user.findFirstOrThrow({ where: { role: Role.ASSISTANT } })).id,
        patientId: patients[1].id,
        content: 'Prescription refill request processed for Metformin 500mg. Pharmacy notified. Patient advised to pick up within 48 hours.',
        type: NoteType.ASSISTANT_REPLY,
      },
    });

    // 1 DoctorReferral PENDING
    await prisma.doctorReferral.create({
      data: {
        fromDoctorId: doctors[0].id,
        toDoctorId: doctors[1].id,
        patientId: patients[0].id,
        status: ReferralStatus.PENDING,
        permissionGranted: false,
        notes: 'Patient experiencing recurring headaches alongside hypertension. Referring to neurology for evaluation of possible secondary hypertensive headaches.',
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
