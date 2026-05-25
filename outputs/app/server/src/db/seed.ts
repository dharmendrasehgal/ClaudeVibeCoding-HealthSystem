import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { eq, and } from 'drizzle-orm';

import { db, pool } from '../lib/db';
import {
  users,
  patientProfiles,
  doctorProfiles,
  hodProfiles,
  doctorPatientAssignments,
  doctorReferrals,
  notes,
  settings,
} from './schema';

async function main() {
  const passwordHash = await bcrypt.hash('password@123', 12);

  // ── Clinic settings ────────────────────────────────────────────────────────
  await db
    .insert(settings)
    .values({ key: 'clinic_name', value: 'City General Hospital' })
    .onConflictDoNothing();

  // ── Admin ──────────────────────────────────────────────────────────────────
  let [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'admin@clinic.com'))
    .limit(1);
  if (!admin) {
    [admin] = await db
      .insert(users)
      .values({ email: 'admin@clinic.com', passwordHash, role: 'ADMIN', phone: '+1-555-000-0001' })
      .returning({ id: users.id });
  }

  // ── HODs ──────────────────────────────────────────────────────────────────
  const hodData = [
    { email: 'hod1@clinic.com', name: 'Dr. Sarah Mitchell', department: 'Cardiology', phone: '+1-555-010-0001' },
    { email: 'hod2@clinic.com', name: 'Dr. James Patel',    department: 'Neurology',  phone: '+1-555-010-0002' },
  ];

  const hods: { id: string }[] = [];
  for (const h of hodData) {
    let [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, h.email)).limit(1);
    if (!existing) {
      [existing] = await db.transaction(async (tx) => {
        const [u] = await tx
          .insert(users)
          .values({ email: h.email, passwordHash, role: 'HOD', phone: h.phone })
          .returning({ id: users.id });
        await tx.insert(hodProfiles).values({ userId: u.id, name: h.name, department: h.department });
        return [u];
      });
    }
    hods.push(existing);
  }

  // ── Doctors ───────────────────────────────────────────────────────────────
  const doctorData = [
    { email: 'doctor1@clinic.com', name: 'Dr. Emily Chen',   specialization: 'Cardiologist',      department: 'Cardiology',    phone: '+1-555-020-0001' },
    { email: 'doctor2@clinic.com', name: 'Dr. Robert Singh', specialization: 'Neurologist',        department: 'Neurology',     phone: '+1-555-020-0002' },
    { email: 'doctor3@clinic.com', name: 'Dr. Laura Kim',    specialization: 'Pediatrician',       department: 'Pediatrics',    phone: '+1-555-020-0003' },
    { email: 'doctor4@clinic.com', name: 'Dr. Mark Evans',   specialization: 'Orthopedic Surgeon', department: 'Orthopedics',   phone: '+1-555-020-0004' },
    { email: 'doctor5@clinic.com', name: 'Dr. Priya Nair',   specialization: 'Dermatologist',      department: 'Dermatology',   phone: '+1-555-020-0005' },
  ];

  const doctors: { id: string }[] = [];
  for (const d of doctorData) {
    let [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email)).limit(1);
    if (!existing) {
      [existing] = await db.transaction(async (tx) => {
        const [u] = await tx
          .insert(users)
          .values({ email: d.email, passwordHash, role: 'DOCTOR', phone: d.phone })
          .returning({ id: users.id });
        await tx
          .insert(doctorProfiles)
          .values({ userId: u.id, name: d.name, specialization: d.specialization, department: d.department });
        return [u];
      });
    }
    doctors.push(existing);
  }

  // ── Assistants ────────────────────────────────────────────────────────────
  for (let i = 1; i <= 10; i++) {
    const email = `assistant${i}@clinic.com`;
    const phone = `+1-555-030-00${String(i).padStart(2, '0')}`;
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (!existing) {
      await db.insert(users).values({ email, passwordHash, role: 'ASSISTANT', phone });
    }
  }

  // ── Patients ──────────────────────────────────────────────────────────────
  const patientData = [
    {
      email: 'patient1@clinic.com', name: 'Alice Johnson', age: 34, gender: 'Female',
      phone: '+1-555-040-0001', bloodType: 'A+', heightCm: 165, weightKg: 68,
      systolicBp: 148, diastolicBp: 92, heartRate: 78,
      primaryComplaint: 'Persistent headaches and occasional dizziness',
      medicalHistory: 'Hypertension diagnosed 2019', medications: 'Lisinopril 10mg daily',
      allergies: 'Penicillin', chronicConditions: ['Hypertension'],
      surgicalHistory: 'Appendectomy 2012', familyHistory: 'Father: hypertension, Mother: diabetes',
      smokingStatus: 'Never', alcoholConsumption: 'Occasionally',
      emergencyContactName: 'John Johnson', emergencyContactPhone: '+1-555-040-9001',
      insuranceId: 'INS-AJ-2023-001',
      vaccinationRecords: 'COVID-19 (2021, 2022 booster), Flu (annual), Tetanus (2018)',
      currentSymptoms: ['Headache', 'Dizziness'],
    },
    {
      email: 'patient2@clinic.com', name: 'Bob Williams', age: 52, gender: 'Male',
      phone: '+1-555-040-0002', bloodType: 'O+', heightCm: 178, weightKg: 95,
      systolicBp: 135, diastolicBp: 85, heartRate: 82,
      primaryComplaint: 'Fatigue and frequent urination',
      medicalHistory: 'Type 2 Diabetes diagnosed 2015', medications: 'Metformin 500mg twice daily',
      allergies: 'None', chronicConditions: ['Diabetes Type 2'],
      surgicalHistory: 'None', familyHistory: 'Father: diabetes, Sibling: hypertension',
      smokingStatus: 'Former', alcoholConsumption: 'Never',
      emergencyContactName: 'Mary Williams', emergencyContactPhone: '+1-555-040-9002',
      insuranceId: 'INS-BW-2023-002',
      vaccinationRecords: 'COVID-19 (2021), Flu (annual), Pneumococcal (2020)',
      currentSymptoms: ['Fatigue', 'Frequent urination', 'Blurred vision'],
    },
    {
      email: 'patient3@clinic.com', name: 'Carol Davis', age: 29, gender: 'Female',
      phone: '+1-555-040-0003', bloodType: 'B+', heightCm: 160, weightKg: 58,
      systolicBp: 118, diastolicBp: 76, heartRate: 72,
      primaryComplaint: 'Wheezing and shortness of breath on exertion',
      medicalHistory: 'Asthma diagnosed age 8', medications: 'Albuterol inhaler PRN',
      allergies: 'Aspirin', chronicConditions: ['Asthma'],
      surgicalHistory: 'None', familyHistory: 'Mother: asthma',
      smokingStatus: 'Never', alcoholConsumption: 'Occasionally',
      emergencyContactName: 'Tom Davis', emergencyContactPhone: '+1-555-040-9003',
      insuranceId: 'INS-CD-2023-003',
      vaccinationRecords: 'COVID-19 (2021, 2022), Flu (annual)',
      currentSymptoms: ['Wheezing', 'Shortness of breath'],
    },
    {
      email: 'patient4@clinic.com', name: 'David Martinez', age: 67, gender: 'Male',
      phone: '+1-555-040-0004', bloodType: 'AB-', heightCm: 172, weightKg: 82,
      systolicBp: 145, diastolicBp: 90, heartRate: 68,
      primaryComplaint: 'Chest discomfort on walking stairs',
      medicalHistory: 'Coronary Artery Disease, stent placed 2018', medications: 'Atorvastatin 40mg, Aspirin 81mg daily',
      allergies: 'Sulfa drugs', chronicConditions: ['Coronary Artery Disease', 'Hypertension'],
      surgicalHistory: 'Coronary stent 2018', familyHistory: 'Father: heart attack age 60',
      smokingStatus: 'Former', alcoholConsumption: 'Never',
      emergencyContactName: 'Rosa Martinez', emergencyContactPhone: '+1-555-040-9004',
      insuranceId: 'INS-DM-2023-004',
      vaccinationRecords: 'COVID-19 (2021, 2022, 2023 booster), Flu (annual), Pneumococcal (2022)',
      currentSymptoms: ['Chest discomfort', 'Fatigue'],
    },
    {
      email: 'patient5@clinic.com', name: 'Eva Thompson', age: 45, gender: 'Female',
      phone: '+1-555-040-0005', bloodType: 'A-', heightCm: 168, weightKg: 65,
      systolicBp: 122, diastolicBp: 80, heartRate: 74,
      primaryComplaint: 'Severe throbbing headache with light sensitivity',
      medicalHistory: 'Chronic migraines, 2-3 episodes/month', medications: 'Sumatriptan 50mg PRN',
      allergies: 'None', chronicConditions: ['Migraines'],
      surgicalHistory: 'None', familyHistory: 'Mother: migraines',
      smokingStatus: 'Never', alcoholConsumption: 'Occasionally',
      emergencyContactName: 'Chris Thompson', emergencyContactPhone: '+1-555-040-9005',
      insuranceId: 'INS-ET-2023-005',
      vaccinationRecords: 'COVID-19 (2021, 2022), Flu (annual)',
      currentSymptoms: ['Headache', 'Photophobia', 'Nausea'],
    },
    { email: 'patient6@clinic.com',  name: 'Frank Garcia',    age: 38, gender: 'Male',   phone: '+1-555-040-0006', bloodType: 'O-',  heightCm: 180, weightKg: 88, systolicBp: 125, diastolicBp: 82, heartRate: 76, primaryComplaint: 'Lower back pain radiating to left leg', medicalHistory: 'Lumbar disc herniation', medications: 'Ibuprofen 400mg PRN', allergies: 'Codeine', chronicConditions: [], surgicalHistory: 'None', familyHistory: 'None significant', smokingStatus: 'Never', alcoholConsumption: 'Occasionally', emergencyContactName: 'Maria Garcia', emergencyContactPhone: '+1-555-040-9006', insuranceId: 'INS-FG-2023-006', vaccinationRecords: 'COVID-19 (2021)', currentSymptoms: ['Back pain', 'Leg pain'] },
    { email: 'patient7@clinic.com',  name: 'Grace Lee',       age: 61, gender: 'Female', phone: '+1-555-040-0007', bloodType: 'B-',  heightCm: 158, weightKg: 72, systolicBp: 130, diastolicBp: 84, heartRate: 70, primaryComplaint: 'Joint pain and stiffness in knees', medicalHistory: 'Osteoarthritis bilateral knees', medications: 'Celecoxib 200mg daily', allergies: 'None', chronicConditions: ['Osteoarthritis'], surgicalHistory: 'None', familyHistory: 'Mother: arthritis', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'Daniel Lee', emergencyContactPhone: '+1-555-040-9007', insuranceId: 'INS-GL-2023-007', vaccinationRecords: 'COVID-19 (2021, 2022, 2023), Flu (annual)', currentSymptoms: ['Joint pain', 'Morning stiffness'] },
    { email: 'patient8@clinic.com',  name: 'Henry Brown',     age: 23, gender: 'Male',   phone: '+1-555-040-0008', bloodType: 'AB+', heightCm: 175, weightKg: 70, systolicBp: 115, diastolicBp: 74, heartRate: 68, primaryComplaint: 'Itchy, inflamed skin patches', medicalHistory: 'Atopic eczema since childhood', medications: 'Hydrocortisone cream 1%', allergies: 'Latex', chronicConditions: ['Eczema'], surgicalHistory: 'None', familyHistory: 'Sibling: eczema', smokingStatus: 'Never', alcoholConsumption: 'Occasionally', emergencyContactName: 'Janet Brown', emergencyContactPhone: '+1-555-040-9008', insuranceId: 'INS-HB-2023-008', vaccinationRecords: 'COVID-19 (2021), Flu (annual)', currentSymptoms: ['Skin rash', 'Itching'] },
    { email: 'patient9@clinic.com',  name: 'Iris Wilson',     age: 55, gender: 'Female', phone: '+1-555-040-0009', bloodType: 'O+',  heightCm: 162, weightKg: 74, systolicBp: 120, diastolicBp: 78, heartRate: 72, primaryComplaint: 'Fatigue, weight gain, cold intolerance', medicalHistory: 'Hypothyroidism diagnosed 2010', medications: 'Levothyroxine 50mcg daily', allergies: 'None', chronicConditions: ['Hypothyroidism'], surgicalHistory: 'None', familyHistory: 'Mother: thyroid disease', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'George Wilson', emergencyContactPhone: '+1-555-040-9009', insuranceId: 'INS-IW-2023-009', vaccinationRecords: 'COVID-19 (2021, 2022), Flu (annual)', currentSymptoms: ['Fatigue', 'Weight gain'] },
    { email: 'patient10@clinic.com', name: 'Jack Anderson',   age: 42, gender: 'Male',   phone: '+1-555-040-0010', bloodType: 'A+',  heightCm: 183, weightKg: 90, systolicBp: 128, diastolicBp: 83, heartRate: 75, primaryComplaint: 'Heartburn and regurgitation after meals', medicalHistory: 'GERD diagnosed 2020', medications: 'Omeprazole 20mg daily', allergies: 'None', chronicConditions: ['GERD'], surgicalHistory: 'Cholecystectomy 2019', familyHistory: 'Father: peptic ulcer', smokingStatus: 'Former', alcoholConsumption: 'Occasionally', emergencyContactName: 'Lisa Anderson', emergencyContactPhone: '+1-555-040-9010', insuranceId: 'INS-JA-2023-010', vaccinationRecords: 'COVID-19 (2021), Flu (annual)', currentSymptoms: ['Heartburn', 'Regurgitation'] },
    { email: 'patient11@clinic.com', name: 'Karen Thomas',    age: 31, gender: 'Female', phone: '+1-555-040-0011', bloodType: 'B+',  heightCm: 164, weightKg: 60, systolicBp: 116, diastolicBp: 75, heartRate: 70, primaryComplaint: 'Persistent worry and difficulty sleeping', medicalHistory: 'Generalized anxiety disorder', medications: 'Sertraline 50mg daily', allergies: 'None', chronicConditions: ['Anxiety Disorder'], surgicalHistory: 'None', familyHistory: 'Mother: depression', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'Paul Thomas', emergencyContactPhone: '+1-555-040-9011', insuranceId: 'INS-KT-2023-011', vaccinationRecords: 'COVID-19 (2021, 2022)', currentSymptoms: ['Anxiety', 'Insomnia'] },
    { email: 'patient12@clinic.com', name: 'Leo Jackson',     age: 48, gender: 'Male',   phone: '+1-555-040-0012', bloodType: 'O+',  heightCm: 176, weightKg: 88, systolicBp: 142, diastolicBp: 88, heartRate: 80, primaryComplaint: 'Headache and occasional blurred vision', medicalHistory: 'Hypertension, High cholesterol', medications: 'Amlodipine 5mg, Rosuvastatin 10mg daily', allergies: 'Penicillin', chronicConditions: ['Hypertension', 'Hypercholesterolemia'], surgicalHistory: 'None', familyHistory: 'Father: stroke, Mother: hypertension', smokingStatus: 'Former', alcoholConsumption: 'Occasionally', emergencyContactName: 'Sandra Jackson', emergencyContactPhone: '+1-555-040-9012', insuranceId: 'INS-LJ-2023-012', vaccinationRecords: 'COVID-19 (2021, 2022, 2023)', currentSymptoms: ['Headache', 'Blurred vision'] },
    { email: 'patient13@clinic.com', name: 'Mia White',       age: 27, gender: 'Female', phone: '+1-555-040-0013', bloodType: 'A-',  heightCm: 167, weightKg: 57, systolicBp: 112, diastolicBp: 72, heartRate: 66, primaryComplaint: 'Annual health check-up', medicalHistory: 'No significant history', medications: 'None', allergies: 'None', chronicConditions: [], surgicalHistory: 'None', familyHistory: 'None significant', smokingStatus: 'Never', alcoholConsumption: 'Occasionally', emergencyContactName: 'James White', emergencyContactPhone: '+1-555-040-9013', insuranceId: 'INS-MW-2023-013', vaccinationRecords: 'COVID-19 (2021, 2022), Flu (annual)', currentSymptoms: [] },
    { email: 'patient14@clinic.com', name: 'Nathan Harris',   age: 73, gender: 'Male',   phone: '+1-555-040-0014', bloodType: 'B+',  heightCm: 170, weightKg: 78, systolicBp: 138, diastolicBp: 86, heartRate: 65, primaryComplaint: 'Palpitations and shortness of breath', medicalHistory: 'Atrial Fibrillation, rate controlled', medications: 'Warfarin 5mg daily, Metoprolol 25mg', allergies: 'None', chronicConditions: ['Atrial Fibrillation', 'Hypertension'], surgicalHistory: 'Hip replacement 2020', familyHistory: 'Father: heart failure', smokingStatus: 'Former', alcoholConsumption: 'Never', emergencyContactName: 'Anne Harris', emergencyContactPhone: '+1-555-040-9014', insuranceId: 'INS-NH-2023-014', vaccinationRecords: 'COVID-19 (2021, 2022, 2023), Flu (annual), Pneumococcal', currentSymptoms: ['Palpitations', 'Dyspnoea'] },
    { email: 'patient15@clinic.com', name: 'Olivia Martin',   age: 36, gender: 'Female', phone: '+1-555-040-0015', bloodType: 'AB+', heightCm: 163, weightKg: 72, systolicBp: 120, diastolicBp: 78, heartRate: 76, primaryComplaint: 'Irregular periods and difficulty conceiving', medicalHistory: 'Polycystic ovary syndrome', medications: 'Metformin 1000mg daily', allergies: 'None', chronicConditions: ['PCOS'], surgicalHistory: 'None', familyHistory: 'Sister: PCOS', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'Chris Martin', emergencyContactPhone: '+1-555-040-9015', insuranceId: 'INS-OM-2023-015', vaccinationRecords: 'COVID-19 (2021, 2022)', currentSymptoms: ['Irregular periods', 'Weight gain'] },
    { email: 'patient16@clinic.com', name: 'Paul Thompson',   age: 59, gender: 'Male',   phone: '+1-555-040-0016', bloodType: 'O-',  heightCm: 174, weightKg: 80, systolicBp: 132, diastolicBp: 84, heartRate: 74, primaryComplaint: 'Swelling in legs and reduced urine output', medicalHistory: 'Chronic kidney disease stage 2', medications: 'Losartan 50mg daily', allergies: 'NSAIDs', chronicConditions: ['Chronic Kidney Disease'], surgicalHistory: 'None', familyHistory: 'Father: kidney failure', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'Helen Thompson', emergencyContactPhone: '+1-555-040-9016', insuranceId: 'INS-PT-2023-016', vaccinationRecords: 'COVID-19 (2021, 2022, 2023), Flu (annual), Hepatitis B', currentSymptoms: ['Leg swelling', 'Fatigue'] },
    { email: 'patient17@clinic.com', name: 'Quinn Moore',     age: 44, gender: 'Female', phone: '+1-555-040-0017', bloodType: 'A+',  heightCm: 166, weightKg: 63, systolicBp: 118, diastolicBp: 76, heartRate: 72, primaryComplaint: 'Low mood and loss of interest in activities', medicalHistory: 'Major depressive disorder', medications: 'Escitalopram 10mg daily', allergies: 'None', chronicConditions: ['Depression'], surgicalHistory: 'None', familyHistory: 'Mother: depression, Father: anxiety', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'Sam Moore', emergencyContactPhone: '+1-555-040-9017', insuranceId: 'INS-QM-2023-017', vaccinationRecords: 'COVID-19 (2021, 2022)', currentSymptoms: ['Low mood', 'Insomnia', 'Fatigue'] },
    { email: 'patient18@clinic.com', name: 'Ryan Taylor',     age: 19, gender: 'Male',   phone: '+1-555-040-0018', bloodType: 'B-',  heightCm: 179, weightKg: 72, systolicBp: 118, diastolicBp: 74, heartRate: 70, primaryComplaint: 'Painful inflamed spots on face and back', medicalHistory: 'Acne vulgaris moderate', medications: 'Doxycycline 100mg daily, Benzoyl peroxide gel', allergies: 'None', chronicConditions: [], surgicalHistory: 'None', familyHistory: 'Father: acne history', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'Jane Taylor', emergencyContactPhone: '+1-555-040-9018', insuranceId: 'INS-RT-2023-018', vaccinationRecords: 'COVID-19 (2021), HPV (2020)', currentSymptoms: ['Acne', 'Skin inflammation'] },
    { email: 'patient19@clinic.com', name: 'Sofia Clark',     age: 50, gender: 'Female', phone: '+1-555-040-0019', bloodType: 'O+',  heightCm: 162, weightKg: 67, systolicBp: 124, diastolicBp: 80, heartRate: 75, primaryComplaint: 'Routine oncology follow-up, breast cancer remission', medicalHistory: 'Breast cancer stage IIA, in remission 3 years', medications: 'Tamoxifen 20mg daily', allergies: 'Sulfa drugs', chronicConditions: ['Breast Cancer (remission)'], surgicalHistory: 'Lumpectomy 2021, sentinel node biopsy', familyHistory: 'Aunt: breast cancer', smokingStatus: 'Never', alcoholConsumption: 'Never', emergencyContactName: 'Mark Clark', emergencyContactPhone: '+1-555-040-9019', insuranceId: 'INS-SC-2023-019', vaccinationRecords: 'COVID-19 (2021, 2022, 2023), Flu (annual)', currentSymptoms: [] },
    { email: 'patient20@clinic.com', name: 'Tyler Lewis',     age: 33, gender: 'Male',   phone: '+1-555-040-0020', bloodType: 'A+',  heightCm: 180, weightKg: 76, systolicBp: 120, diastolicBp: 78, heartRate: 68, primaryComplaint: 'Abdominal cramping and alternating constipation/diarrhoea', medicalHistory: 'Irritable bowel syndrome', medications: 'Mebeverine 135mg three times daily', allergies: 'None', chronicConditions: ['IBS'], surgicalHistory: 'None', familyHistory: 'None significant', smokingStatus: 'Never', alcoholConsumption: 'Occasionally', emergencyContactName: 'Amy Lewis', emergencyContactPhone: '+1-555-040-9020', insuranceId: 'INS-TL-2023-020', vaccinationRecords: 'COVID-19 (2021, 2022)', currentSymptoms: ['Abdominal cramps', 'Bloating'] },
  ];

  const patients: { id: string }[] = [];
  for (const p of patientData) {
    let [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, p.email)).limit(1);
    if (!existing) {
      [existing] = await db.transaction(async (tx) => {
        const [u] = await tx
          .insert(users)
          .values({ email: p.email, passwordHash, role: 'PATIENT', phone: p.phone })
          .returning({ id: users.id });
        await tx.insert(patientProfiles).values({
          userId: u.id,
          name: p.name,
          age: p.age,
          gender: p.gender,
          bloodType: p.bloodType,
          heightCm: p.heightCm,
          weightKg: p.weightKg,
          systolicBp: p.systolicBp,
          diastolicBp: p.diastolicBp,
          heartRate: p.heartRate,
          primaryComplaint: p.primaryComplaint,
          medicalHistory: p.medicalHistory,
          medications: p.medications,
          allergies: p.allergies,
          chronicConditions: p.chronicConditions,
          surgicalHistory: p.surgicalHistory,
          familyHistory: p.familyHistory,
          smokingStatus: p.smokingStatus,
          alcoholConsumption: p.alcoholConsumption,
          emergencyContactName: p.emergencyContactName,
          emergencyContactPhone: p.emergencyContactPhone,
          insuranceId: p.insuranceId,
          vaccinationRecords: p.vaccinationRecords,
          currentSymptoms: p.currentSymptoms,
        });
        return [u];
      });
    }
    patients.push(existing);
  }

  // ── APPROVED Assignments ──────────────────────────────────────────────────
  const approvedPairs = [
    [0, 0], [0, 1], [1, 2], [1, 3], [2, 4],
    [2, 5], [3, 6], [3, 7], [4, 8], [4, 9],
  ];

  for (const [dIdx, pIdx] of approvedPairs) {
    const doctorId = doctors[dIdx].id;
    const patientId = patients[pIdx].id;
    const [existing] = await db
      .select({ id: doctorPatientAssignments.id })
      .from(doctorPatientAssignments)
      .where(and(eq(doctorPatientAssignments.doctorId, doctorId), eq(doctorPatientAssignments.patientId, patientId)))
      .limit(1);
    if (!existing) {
      await db.insert(doctorPatientAssignments).values({
        doctorId, patientId, assignedById: admin.id, approverId: hods[0].id, status: 'APPROVED',
      });
    }
  }

  // ── PENDING Assignments ───────────────────────────────────────────────────
  const pendingPairs = [[0, 10], [1, 11], [2, 12], [3, 13], [4, 14]];

  for (const [dIdx, pIdx] of pendingPairs) {
    const doctorId = doctors[dIdx].id;
    const patientId = patients[pIdx].id;
    const [existing] = await db
      .select({ id: doctorPatientAssignments.id })
      .from(doctorPatientAssignments)
      .where(and(eq(doctorPatientAssignments.doctorId, doctorId), eq(doctorPatientAssignments.patientId, patientId)))
      .limit(1);
    if (!existing) {
      await db.insert(doctorPatientAssignments).values({ doctorId, patientId, assignedById: admin.id, status: 'PENDING' });
    }
  }

  // ── Notes + Threaded conversation ─────────────────────────────────────────
  const [existingNote] = await db
    .select({ id: notes.id })
    .from(notes)
    .where(eq(notes.authorId, doctors[0].id))
    .limit(1);

  if (!existingNote) {
    const [note1] = await db
      .insert(notes)
      .values({
        authorId: doctors[0].id,
        patientId: patients[0].id,
        content: 'Patient presents with elevated blood pressure (148/92 mmHg). Reviewed current Lisinopril dosage. Recommend increasing to 20mg daily. Follow-up in 4 weeks.',
        type: 'DOCTOR_NOTE',
      })
      .returning({ id: notes.id });

    await db.insert(notes).values({
      authorId: doctors[0].id,
      patientId: patients[1].id,
      content: 'HbA1c levels at 7.8%, slightly above target. Discussed dietary changes and increased physical activity. Continue current Metformin dosage. Schedule lab work in 3 months.',
      type: 'DOCTOR_NOTE',
    });

    await db.insert(notes).values({
      authorId: doctors[1].id,
      patientId: patients[2].id,
      content: 'Patient reports 3 migraine episodes in the past month. Current Sumatriptan effective for acute relief. Consider preventive therapy if frequency increases.',
      type: 'DOCTOR_NOTE',
    });

    const [assistant] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'ASSISTANT'))
      .limit(1);

    if (assistant) {
      await db.insert(notes).values({
        authorId: assistant.id,
        patientId: patients[0].id,
        content: 'Patient called to confirm appointment. Reminded about fasting blood work required. Patient confirmed receipt of instructions.',
        type: 'ASSISTANT_REPLY',
      });

      const [question] = await db.insert(notes).values({
        authorId: assistant.id,
        patientId: patients[0].id,
        content: 'Should the patient also have an ECG done before the follow-up visit given the elevated BP reading?',
        type: 'QUESTION',
        parentId: note1.id,
      }).returning({ id: notes.id });

      // Doctor replies to assistant question (threaded)
      await db.insert(notes).values({
        authorId: doctors[0].id,
        patientId: patients[0].id,
        content: 'Yes, please schedule an ECG. Also request lipid panel and renal function tests.',
        type: 'DOCTOR_REPLY',
        parentId: question.id,
      });
    }

    await db.insert(doctorReferrals).values({
      fromDoctorId: doctors[0].id,
      toDoctorId: doctors[1].id,
      patientId: patients[0].id,
      status: 'PENDING',
      permissionGranted: false,
      notes: 'Patient experiencing recurring headaches alongside hypertension. Referring to neurology for evaluation of possible secondary hypertensive headaches.',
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
    await pool.end();
  });
