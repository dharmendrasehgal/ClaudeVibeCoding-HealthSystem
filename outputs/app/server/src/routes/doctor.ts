import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';

import { db } from '../lib/db';
import {
  users,
  patientProfiles,
  doctorProfiles,
  doctorPatientAssignments,
  doctorReferrals,
  notes,
} from '../db/schema';
import { Role } from '../types/prisma-enums';
import { logAction } from '../lib/audit';
import { authenticate, AuthenticatedRequest } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router = Router();

router.use(authenticate);
router.use(authorize(Role.DOCTOR));

// ── Schemas ───────────────────────────────────────────────────────────────────

const createNoteSchema = z.object({ content: z.string().min(1) });
const updateNoteSchema = z.object({ content: z.string().min(1) });

const createReferralSchema = z.object({
  toDoctorId: z.string().min(1),
  patientId: z.string().min(1),
  notes: z.string().default(''),
});

// ── GET /api/doctor/patients ──────────────────────────────────────────────────

router.get('/patients', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;

    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        patientProfile: patientProfiles,
      })
      .from(doctorPatientAssignments)
      .innerJoin(users, eq(doctorPatientAssignments.patientId, users.id))
      .leftJoin(patientProfiles, eq(patientProfiles.userId, users.id))
      .where(
        and(
          eq(doctorPatientAssignments.doctorId, doctorId),
          eq(doctorPatientAssignments.status, 'APPROVED'),
        ),
      )
      .orderBy(doctorPatientAssignments.createdAt);

    res.json({ patients: rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/doctor/patients/:patientId ───────────────────────────────────────

router.get('/patients/:patientId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;
    const { patientId } = req.params;

    const [assignment] = await db
      .select({ id: doctorPatientAssignments.id })
      .from(doctorPatientAssignments)
      .where(
        and(
          eq(doctorPatientAssignments.doctorId, doctorId),
          eq(doctorPatientAssignments.patientId, patientId),
          eq(doctorPatientAssignments.status, 'APPROVED'),
        ),
      )
      .limit(1);

    if (!assignment) {
      res.status(403).json({ error: 'Not authorized to view this patient' });
      return;
    }

    const [patient] = await db
      .select({
        id: users.id,
        email: users.email,
        patientProfile: patientProfiles,
      })
      .from(users)
      .leftJoin(patientProfiles, eq(patientProfiles.userId, users.id))
      .where(eq(users.id, patientId))
      .limit(1);

    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const patientNotes = await db
      .select({
        id: notes.id,
        content: notes.content,
        type: notes.type,
        createdAt: notes.createdAt,
        authorEmail: users.email,
        authorRole: users.role,
      })
      .from(notes)
      .innerJoin(users, eq(notes.authorId, users.id))
      .where(eq(notes.patientId, patientId))
      .orderBy(notes.createdAt);

    res.json({ patient, notes: patientNotes });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/doctor/patients/:patientId/notes ────────────────────────────────

router.post('/patients/:patientId/notes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;
    const { patientId } = req.params;
    const { content } = createNoteSchema.parse(req.body);

    const [assignment] = await db
      .select({ id: doctorPatientAssignments.id })
      .from(doctorPatientAssignments)
      .where(
        and(
          eq(doctorPatientAssignments.doctorId, doctorId),
          eq(doctorPatientAssignments.patientId, patientId),
          eq(doctorPatientAssignments.status, 'APPROVED'),
        ),
      )
      .limit(1);

    if (!assignment) {
      res.status(403).json({ error: 'Not authorized to add notes for this patient' });
      return;
    }

    const [note] = await db
      .insert(notes)
      .values({ authorId: doctorId, patientId, content, type: 'DOCTOR_NOTE' })
      .returning();

    await logAction(doctorId, 'CREATE_NOTE', 'Note', note.id, { patientId });

    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/doctor/notes/:noteId ─────────────────────────────────────────────

router.put('/notes/:noteId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;
    const { noteId } = req.params;
    const { content } = updateNoteSchema.parse(req.body);

    const [existing] = await db
      .select()
      .from(notes)
      .where(eq(notes.id, noteId))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    if (existing.authorId !== doctorId) {
      res.status(403).json({ error: 'Not authorized to update this note' });
      return;
    }

    const [note] = await db
      .update(notes)
      .set({ content, updatedAt: new Date() })
      .where(eq(notes.id, noteId))
      .returning();

    await logAction(doctorId, 'UPDATE_NOTE', 'Note', note.id);
    res.json({ note });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/doctor/notes/:noteId/reply ─────────────────────────────────────

router.post('/notes/:noteId/reply', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;
    const { noteId } = req.params;
    const { content } = createNoteSchema.parse(req.body);

    const [parentNote] = await db
      .select({ id: notes.id, patientId: notes.patientId })
      .from(notes)
      .where(eq(notes.id, noteId))
      .limit(1);

    if (!parentNote) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    const [assignment] = await db
      .select({ id: doctorPatientAssignments.id })
      .from(doctorPatientAssignments)
      .where(
        and(
          eq(doctorPatientAssignments.doctorId, doctorId),
          eq(doctorPatientAssignments.patientId, parentNote.patientId),
          eq(doctorPatientAssignments.status, 'APPROVED'),
        ),
      )
      .limit(1);

    if (!assignment) {
      res.status(403).json({ error: 'Not authorized to reply for this patient' });
      return;
    }

    const [note] = await db
      .insert(notes)
      .values({
        authorId: doctorId,
        patientId: parentNote.patientId,
        content,
        type: 'DOCTOR_REPLY',
        parentId: noteId,
      })
      .returning();

    await logAction(doctorId, 'CREATE_DOCTOR_REPLY', 'Note', note.id, { patientId: parentNote.patientId, parentNoteId: noteId });
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/doctor/referrals ────────────────────────────────────────────────

router.post('/referrals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const fromDoctorId = (req as AuthenticatedRequest).user.id;
    const { toDoctorId, patientId, notes: referralNotes } = createReferralSchema.parse(req.body);

    const [assignment] = await db
      .select({ id: doctorPatientAssignments.id })
      .from(doctorPatientAssignments)
      .where(
        and(
          eq(doctorPatientAssignments.doctorId, fromDoctorId),
          eq(doctorPatientAssignments.patientId, patientId),
          eq(doctorPatientAssignments.status, 'APPROVED'),
        ),
      )
      .limit(1);

    if (!assignment) {
      res.status(403).json({ error: 'Not authorized to refer this patient' });
      return;
    }

    const [referral] = await db
      .insert(doctorReferrals)
      .values({ fromDoctorId, toDoctorId, patientId, notes: referralNotes })
      .returning();

    await logAction(fromDoctorId, 'CREATE_REFERRAL', 'DoctorReferral', referral.id, { toDoctorId, patientId });
    res.status(201).json({ referral });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/doctor/referrals ─────────────────────────────────────────────────

router.get('/referrals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;

    const toDoctor = db.select({ id: users.id, email: users.email }).from(users).as('to_doctor');
    const fromDoctor = db.select({ id: users.id, email: users.email }).from(users).as('from_doctor');
    const patient = db.select({ id: users.id, email: users.email }).from(users).as('ref_patient');

    const [sent, received] = await Promise.all([
      db
        .select({
          id: doctorReferrals.id,
          patientId: doctorReferrals.patientId,
          status: doctorReferrals.status,
          permissionGranted: doctorReferrals.permissionGranted,
          notes: doctorReferrals.notes,
          createdAt: doctorReferrals.createdAt,
          toDoctorEmail: toDoctor.email,
          patientEmail: patient.email,
          patientProfile: patientProfiles,
        })
        .from(doctorReferrals)
        .innerJoin(toDoctor, eq(doctorReferrals.toDoctorId, toDoctor.id))
        .innerJoin(patient, eq(doctorReferrals.patientId, patient.id))
        .leftJoin(patientProfiles, eq(patientProfiles.userId, doctorReferrals.patientId))
        .where(eq(doctorReferrals.fromDoctorId, doctorId))
        .orderBy(doctorReferrals.createdAt),
      db
        .select({
          id: doctorReferrals.id,
          patientId: doctorReferrals.patientId,
          status: doctorReferrals.status,
          permissionGranted: doctorReferrals.permissionGranted,
          notes: doctorReferrals.notes,
          createdAt: doctorReferrals.createdAt,
          fromDoctorEmail: fromDoctor.email,
          patientEmail: patient.email,
          patientProfile: patientProfiles,
        })
        .from(doctorReferrals)
        .innerJoin(fromDoctor, eq(doctorReferrals.fromDoctorId, fromDoctor.id))
        .innerJoin(patient, eq(doctorReferrals.patientId, patient.id))
        .leftJoin(patientProfiles, eq(patientProfiles.userId, doctorReferrals.patientId))
        .where(eq(doctorReferrals.toDoctorId, doctorId))
        .orderBy(doctorReferrals.createdAt),
    ]);

    res.json({ sent, received });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/doctor/referrals/:id/accept ──────────────────────────────────────

router.put('/referrals/:id/accept', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;
    const { id } = req.params;

    const [referral] = await db
      .select()
      .from(doctorReferrals)
      .where(eq(doctorReferrals.id, id))
      .limit(1);

    if (!referral) {
      res.status(404).json({ error: 'Referral not found' });
      return;
    }

    if (referral.toDoctorId !== doctorId) {
      res.status(403).json({ error: 'Not authorized to accept this referral' });
      return;
    }

    const [updated] = await db
      .update(doctorReferrals)
      .set({ status: 'ACCEPTED', permissionGranted: true, updatedAt: new Date() })
      .where(eq(doctorReferrals.id, id))
      .returning();

    await logAction(doctorId, 'ACCEPT_REFERRAL', 'DoctorReferral', id);
    res.json({ referral: updated });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/doctor/referrals/:id/reject ─────────────────────────────────────

router.put('/referrals/:id/reject', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;
    const { id } = req.params;

    const [referral] = await db
      .select()
      .from(doctorReferrals)
      .where(eq(doctorReferrals.id, id))
      .limit(1);

    if (!referral) {
      res.status(404).json({ error: 'Referral not found' });
      return;
    }

    if (referral.toDoctorId !== doctorId) {
      res.status(403).json({ error: 'Not authorized to reject this referral' });
      return;
    }

    const [updated] = await db
      .update(doctorReferrals)
      .set({ status: 'REJECTED', updatedAt: new Date() })
      .where(eq(doctorReferrals.id, id))
      .returning();

    await logAction(doctorId, 'REJECT_REFERRAL', 'DoctorReferral', id);
    res.json({ referral: updated });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/doctor/patients/:patientId/notes ────────────────────────────────

router.get('/patients/:patientId/notes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctorId = (req as AuthenticatedRequest).user.id;
    const { patientId } = req.params;

    const [assignment] = await db
      .select({ id: doctorPatientAssignments.id })
      .from(doctorPatientAssignments)
      .where(
        and(
          eq(doctorPatientAssignments.doctorId, doctorId),
          eq(doctorPatientAssignments.patientId, patientId),
          eq(doctorPatientAssignments.status, 'APPROVED'),
        ),
      )
      .limit(1);

    if (!assignment) {
      res.status(403).json({ error: 'Not authorized to view notes for this patient' });
      return;
    }

    const patientNotes = await db
      .select({
        id: notes.id,
        content: notes.content,
        type: notes.type,
        createdAt: notes.createdAt,
        updatedAt: notes.updatedAt,
        authorId: notes.authorId,
        patientId: notes.patientId,
        authorEmail: users.email,
        authorRole: users.role,
      })
      .from(notes)
      .innerJoin(users, eq(notes.authorId, users.id))
      .where(eq(notes.patientId, patientId))
      .orderBy(notes.createdAt);

    res.json({ notes: patientNotes });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/doctor/all ───────────────────────────────────────────────────────

router.get('/all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        doctorProfile: doctorProfiles,
      })
      .from(users)
      .leftJoin(doctorProfiles, eq(doctorProfiles.userId, users.id))
      .where(and(eq(users.role, 'DOCTOR'), eq(users.isActive, true)))
      .orderBy(users.createdAt);

    res.json({ doctors: rows });
  } catch (err) {
    next(err);
  }
});

export default router;
