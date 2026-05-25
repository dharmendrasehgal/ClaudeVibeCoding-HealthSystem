import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';

import { db } from '../lib/db';
import {
  users,
  patientProfiles,
  doctorProfiles,
  doctorPatientAssignments,
} from '../db/schema';
import { Role } from '../types/prisma-enums';
import { logAction } from '../lib/audit';
import { authenticate, AuthenticatedRequest } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router = Router();

router.use(authenticate);
router.use(authorize(Role.HOD));

// ── Schemas ───────────────────────────────────────────────────────────────────

const reassignSchema = z.object({ newDoctorId: z.string().min(1) });

// ── GET /api/hod/doctors ──────────────────────────────────────────────────────

router.get('/doctors', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctors = await db
      .select({
        id: users.id,
        email: users.email,
        isActive: users.isActive,
        createdAt: users.createdAt,
        doctorProfile: doctorProfiles,
      })
      .from(users)
      .leftJoin(doctorProfiles, eq(doctorProfiles.userId, users.id))
      .where(eq(users.role, 'DOCTOR'))
      .orderBy(users.createdAt);

    res.json({ doctors });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/hod/patients ─────────────────────────────────────────────────────

router.get('/patients', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patients = await db
      .select({
        id: users.id,
        email: users.email,
        isActive: users.isActive,
        createdAt: users.createdAt,
        patientProfile: patientProfiles,
      })
      .from(users)
      .leftJoin(patientProfiles, eq(patientProfiles.userId, users.id))
      .where(eq(users.role, 'PATIENT'))
      .orderBy(users.createdAt);

    res.json({ patients });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/hod/assignments ──────────────────────────────────────────────────

router.get('/assignments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctor = db.select({ id: users.id, email: users.email }).from(users).as('doc');
    const patient = db.select({ id: users.id, email: users.email }).from(users).as('pat');
    const assignedBy = db.select({ id: users.id, email: users.email }).from(users).as('assigned_by');

    const assignments = await db
      .select({
        id: doctorPatientAssignments.id,
        status: doctorPatientAssignments.status,
        createdAt: doctorPatientAssignments.createdAt,
        doctorEmail: doctor.email,
        doctorProfile: doctorProfiles,
        patientEmail: patient.email,
        patientProfile: patientProfiles,
        assignedByEmail: assignedBy.email,
      })
      .from(doctorPatientAssignments)
      .innerJoin(doctor, eq(doctorPatientAssignments.doctorId, doctor.id))
      .innerJoin(patient, eq(doctorPatientAssignments.patientId, patient.id))
      .innerJoin(assignedBy, eq(doctorPatientAssignments.assignedById, assignedBy.id))
      .leftJoin(doctorProfiles, eq(doctorProfiles.userId, doctorPatientAssignments.doctorId))
      .leftJoin(patientProfiles, eq(patientProfiles.userId, doctorPatientAssignments.patientId))
      .where(eq(doctorPatientAssignments.status, 'PENDING'))
      .orderBy(doctorPatientAssignments.createdAt);

    res.json({ assignments });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/hod/assignments/:id/approve ──────────────────────────────────────

router.put('/assignments/:id/approve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hodId = (req as AuthenticatedRequest).user.id;
    const { id } = req.params;

    const [existing] = await db
      .select()
      .from(doctorPatientAssignments)
      .where(eq(doctorPatientAssignments.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }

    const [assignment] = await db
      .update(doctorPatientAssignments)
      .set({ status: 'APPROVED', approverId: hodId, updatedAt: new Date() })
      .where(eq(doctorPatientAssignments.id, id))
      .returning();

    await logAction(hodId, 'APPROVE_ASSIGNMENT', 'DoctorPatientAssignment', id, {
      doctorId: existing.doctorId,
      patientId: existing.patientId,
    });

    res.json({ assignment });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/hod/assignments/:id/reject ───────────────────────────────────────

router.put('/assignments/:id/reject', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hodId = (req as AuthenticatedRequest).user.id;
    const { id } = req.params;

    const [existing] = await db
      .select()
      .from(doctorPatientAssignments)
      .where(eq(doctorPatientAssignments.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }

    const [assignment] = await db
      .update(doctorPatientAssignments)
      .set({ status: 'REJECTED', approverId: hodId, updatedAt: new Date() })
      .where(eq(doctorPatientAssignments.id, id))
      .returning();

    await logAction(hodId, 'REJECT_ASSIGNMENT', 'DoctorPatientAssignment', id, {
      doctorId: existing.doctorId,
      patientId: existing.patientId,
    });

    res.json({ assignment });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/hod/patients/:patientId/reassign ─────────────────────────────────

router.put('/patients/:patientId/reassign', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hodId = (req as AuthenticatedRequest).user.id;
    const { patientId } = req.params;
    const { newDoctorId } = reassignSchema.parse(req.body);

    const assignment = await db.transaction(async (tx) => {
      const [currentAssignment] = await tx
        .select()
        .from(doctorPatientAssignments)
        .where(
          and(
            eq(doctorPatientAssignments.patientId, patientId),
            eq(doctorPatientAssignments.status, 'APPROVED'),
          ),
        )
        .limit(1);

      if (!currentAssignment) {
        // No current assignment — upsert a new APPROVED one
        const [existing] = await tx
          .select()
          .from(doctorPatientAssignments)
          .where(
            and(
              eq(doctorPatientAssignments.doctorId, newDoctorId),
              eq(doctorPatientAssignments.patientId, patientId),
            ),
          )
          .limit(1);

        if (existing) {
          const [updated] = await tx
            .update(doctorPatientAssignments)
            .set({ status: 'APPROVED', approverId: hodId, updatedAt: new Date() })
            .where(eq(doctorPatientAssignments.id, existing.id))
            .returning();
          return updated;
        }

        const [inserted] = await tx
          .insert(doctorPatientAssignments)
          .values({
            doctorId: newDoctorId,
            patientId,
            assignedById: hodId,
            approverId: hodId,
            status: 'APPROVED',
          })
          .returning();
        return inserted;
      }

      // Reject the old assignment
      await tx
        .update(doctorPatientAssignments)
        .set({ status: 'REJECTED', updatedAt: new Date() })
        .where(eq(doctorPatientAssignments.id, currentAssignment.id));

      // Check if new doctor already has an entry for this patient
      const [existingForNewDoctor] = await tx
        .select()
        .from(doctorPatientAssignments)
        .where(
          and(
            eq(doctorPatientAssignments.doctorId, newDoctorId),
            eq(doctorPatientAssignments.patientId, patientId),
          ),
        )
        .limit(1);

      if (existingForNewDoctor) {
        const [updated] = await tx
          .update(doctorPatientAssignments)
          .set({ status: 'APPROVED', approverId: hodId, updatedAt: new Date() })
          .where(eq(doctorPatientAssignments.id, existingForNewDoctor.id))
          .returning();
        return updated;
      }

      const [inserted] = await tx
        .insert(doctorPatientAssignments)
        .values({
          doctorId: newDoctorId,
          patientId,
          assignedById: hodId,
          approverId: hodId,
          status: 'APPROVED',
        })
        .returning();
      return inserted;
    });

    await logAction(hodId, 'REASSIGN_PATIENT', 'DoctorPatientAssignment', assignment.id, {
      patientId,
      newDoctorId,
    });

    res.json({ assignment });
  } catch (err) {
    next(err);
  }
});

export default router;
