import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';

import { db } from '../lib/db';
import { users, patientProfiles, notes } from '../db/schema';
import { Role } from '../types/prisma-enums';
import { authenticate, AuthenticatedRequest } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { logAction } from '../lib/audit';

const router = Router();

router.use(authenticate);
router.use(authorize(Role.PATIENT));

// ── Schemas ───────────────────────────────────────────────────────────────────

const updateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  age: z.number().int().min(0).max(150).optional(),
  gender: z.string().optional(),
  bloodType: z.string().optional(),
  heightCm: z.number().int().min(0).max(300).optional(),
  weightKg: z.number().int().min(0).max(500).optional(),
  systolicBp: z.number().int().min(0).max(300).optional(),
  diastolicBp: z.number().int().min(0).max(200).optional(),
  heartRate: z.number().int().min(0).max(300).optional(),
  primaryComplaint: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  insuranceId: z.string().optional(),
  chronicConditions: z.array(z.string()).optional(),
  surgicalHistory: z.string().optional(),
  familyHistory: z.string().optional(),
  smokingStatus: z.string().optional(),
  alcoholConsumption: z.string().optional(),
  vaccinationRecords: z.string().optional(),
  currentSymptoms: z.array(z.string()).optional(),
  medicalHistory: z.string().optional(),
  medications: z.string().optional(),
  allergies: z.string().optional(),
});

// ── GET /api/patient/profile ──────────────────────────────────────────────────

router.get('/profile', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;

    const [profile] = await db
      .select()
      .from(patientProfiles)
      .where(eq(patientProfiles.userId, userId))
      .limit(1);

    if (!profile) {
      res.status(404).json({ error: 'Patient profile not found' });
      return;
    }

    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/patient/profile ──────────────────────────────────────────────────

router.put('/profile', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const data = updateProfileSchema.parse(req.body);

    const [existing] = await db
      .select({ id: patientProfiles.id })
      .from(patientProfiles)
      .where(eq(patientProfiles.userId, userId))
      .limit(1);

    let profile;
    if (existing) {
      [profile] = await db
        .update(patientProfiles)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(patientProfiles.userId, userId))
        .returning();
    } else {
      [profile] = await db
        .insert(patientProfiles)
        .values({ userId, ...data })
        .returning();
    }

    await logAction(userId, 'UPDATE_PATIENT_PROFILE', 'PatientProfile', profile.id);
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/patient/notes ────────────────────────────────────────────────────

router.get('/notes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;

    const result = await db
      .select({
        id: notes.id,
        content: notes.content,
        type: notes.type,
        createdAt: notes.createdAt,
        updatedAt: notes.updatedAt,
        authorEmail: users.email,
      })
      .from(notes)
      .innerJoin(users, eq(notes.authorId, users.id))
      .where(and(eq(notes.patientId, userId), eq(notes.type, 'DOCTOR_NOTE')))
      .orderBy(notes.createdAt);

    res.json({ notes: result });
  } catch (err) {
    next(err);
  }
});

export default router;
