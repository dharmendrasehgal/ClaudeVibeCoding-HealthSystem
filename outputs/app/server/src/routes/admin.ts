import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, count, sql, desc } from 'drizzle-orm';

import { db } from '../lib/db';
import {
  users,
  patientProfiles,
  doctorProfiles,
  hodProfiles,
  doctorPatientAssignments,
  notes,
  auditLogs,
  settings,
} from '../db/schema';
import { Role } from '../types/prisma-enums';
import { logAction } from '../lib/audit';
import { authenticate, AuthenticatedRequest } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router = Router();

router.use(authenticate);
router.use(authorize(Role.ADMIN));

// ── Schemas ───────────────────────────────────────────────────────────────────

const updateUserSchema = z.object({
  isActive: z.boolean().optional(),
  email: z.string().email().optional(),
  role: z.nativeEnum(Role).optional(),
  themePreference: z.string().optional(),
});

const themeSchema = z.object({ theme: z.string().min(1) });

const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

// ── GET /api/admin/users ──────────────────────────────────────────────────────

router.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const roleFilter = req.query.role as string | undefined;
    const validRoles = Object.values(Role);

    const result = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
        themePreference: users.themePreference,
        createdAt: users.createdAt,
        patientProfile: patientProfiles,
        doctorProfile: doctorProfiles,
        hodProfile: hodProfiles,
      })
      .from(users)
      .leftJoin(patientProfiles, eq(patientProfiles.userId, users.id))
      .leftJoin(doctorProfiles, eq(doctorProfiles.userId, users.id))
      .leftJoin(hodProfiles, eq(hodProfiles.userId, users.id))
      .where(
        roleFilter && validRoles.includes(roleFilter as Role)
          ? eq(users.role, roleFilter as Role)
          : undefined,
      )
      .orderBy(users.createdAt);

    res.json({ users: result });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/admin/users/:id ──────────────────────────────────────────────────

router.get('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
        themePreference: users.themePreference,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        patientProfile: patientProfiles,
        doctorProfile: doctorProfiles,
        hodProfile: hodProfiles,
      })
      .from(users)
      .leftJoin(patientProfiles, eq(patientProfiles.userId, users.id))
      .leftJoin(doctorProfiles, eq(doctorProfiles.userId, users.id))
      .leftJoin(hodProfiles, eq(hodProfiles.userId, users.id))
      .where(eq(users.id, id))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/admin/users/:id ──────────────────────────────────────────────────

router.put('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminId = (req as AuthenticatedRequest).user.id;
    const { id } = req.params;
    const data = updateUserSchema.parse(req.body);

    const [user] = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
        themePreference: users.themePreference,
      });

    await logAction(adminId, 'UPDATE_USER', 'User', id, data);

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// ── DELETE /api/admin/users/bulk ──────────────────────────────────────────────

router.delete('/users/bulk', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminId = (req as AuthenticatedRequest).user.id;
    const roleFilter = req.query.role as string | undefined;
    const validRoles = Object.values(Role);

    if (!roleFilter || !validRoles.includes(roleFilter as Role)) {
      res.status(400).json({ error: 'Valid ?role= query parameter is required' });
      return;
    }

    if (roleFilter === Role.ADMIN) {
      res.status(400).json({ error: 'Cannot bulk-deactivate admin users' });
      return;
    }

    const deactivated = await db
      .update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.role, roleFilter as Role))
      .returning({ id: users.id });

    await logAction(adminId, 'BULK_DEACTIVATE_USERS', 'User', 'bulk', {
      role: roleFilter,
      count: deactivated.length,
    });

    res.json({ message: `Deactivated ${deactivated.length} users with role ${roleFilter}` });
  } catch (err) {
    next(err);
  }
});

// ── DELETE /api/admin/users/:id ───────────────────────────────────────────────

router.delete('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminId = (req as AuthenticatedRequest).user.id;
    const { id } = req.params;

    const [user] = await db
      .update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
      });

    await logAction(adminId, 'DEACTIVATE_USER', 'User', id);

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/admin/theme ──────────────────────────────────────────────────────

router.put('/theme', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminId = (req as AuthenticatedRequest).user.id;
    const { theme } = themeSchema.parse(req.body);

    const updated = await db
      .update(users)
      .set({ themePreference: theme, updatedAt: new Date() })
      .where(sql`${users.role} != ${'PATIENT'}`)
      .returning({ id: users.id });

    await logAction(adminId, 'UPDATE_THEME', 'User', 'all-non-patients', {
      theme,
      count: updated.length,
    });

    res.json({ message: `Theme updated to '${theme}' for ${updated.length} users` });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/admin/analytics ──────────────────────────────────────────────────

router.get('/analytics', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const countFor = (role: Role) =>
      db
        .select({ value: count() })
        .from(users)
        .where(eq(users.role, role))
        .then((r) => Number(r[0].value));

    const [
      totalPatients,
      totalDoctors,
      totalHODs,
      totalAssistants,
      [{ value: totalAssignments }],
      [{ value: totalNotes }],
      rawActivity,
    ] = await Promise.all([
      countFor(Role.PATIENT),
      countFor(Role.DOCTOR),
      countFor(Role.HOD),
      countFor(Role.ASSISTANT),
      db.select({ value: count() }).from(doctorPatientAssignments),
      db.select({ value: count() }).from(notes),
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          entityType: auditLogs.entityType,
          entityId: auditLogs.entityId,
          timestamp: auditLogs.timestamp,
          userEmail: users.email,
        })
        .from(auditLogs)
        .innerJoin(users, eq(auditLogs.userId, users.id))
        .orderBy(desc(auditLogs.timestamp))
        .limit(10),
    ]);

    const recentActivity = rawActivity.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      timestamp: a.timestamp,
      user: { email: a.userEmail },
    }));

    res.json({
      totalPatients,
      totalDoctors,
      totalHODs,
      totalAssistants,
      totalAssignments: Number(totalAssignments),
      totalNotes: Number(totalNotes),
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/admin/health ─────────────────────────────────────────────────────

router.get('/health', async (req: Request, res: Response, next: NextFunction) => {
  try {
    let dbStatus = 'ok';
    let ollamaStatus = 'unreachable';

    try {
      await db.execute(sql`SELECT 1`);
    } catch {
      dbStatus = 'error';
    }

    const ollamaUrl = process.env.OLLAMA_URL ?? 'http://localhost:11434';
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const ollamaRes = await fetch(`${ollamaUrl}/api/tags`, { signal: controller.signal });
      clearTimeout(timeoutId);
      ollamaStatus = ollamaRes.ok ? 'ok' : 'error';
    } catch {
      ollamaStatus = 'unreachable';
    }

    res.json({
      status: dbStatus === 'ok' ? 'ok' : 'degraded',
      db: dbStatus,
      ollama: ollamaStatus,
      uptime: process.uptime(),
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/admin/audit-log ──────────────────────────────────────────────────

router.get('/audit-log', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const skip = (page - 1) * limit;

    const [rawLogs, [{ value: total }]] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          entityType: auditLogs.entityType,
          entityId: auditLogs.entityId,
          timestamp: auditLogs.timestamp,
          userEmail: users.email,
        })
        .from(auditLogs)
        .innerJoin(users, eq(auditLogs.userId, users.id))
        .orderBy(desc(auditLogs.timestamp))
        .limit(limit)
        .offset(skip),
      db.select({ value: count() }).from(auditLogs),
    ]);

    const logs = rawLogs.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      timestamp: a.timestamp,
      user: { email: a.userEmail },
    }));

    res.json({
      logs,
      pagination: {
        page,
        limit,
        total: Number(total),
        totalPages: Math.ceil(Number(total) / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/admin/settings ───────────────────────────────────────────────────

const settingsSchema = z.object({ key: z.string().min(1), value: z.string() });

router.put('/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { key, value } = settingsSchema.parse(req.body);

    const adminId = (req as AuthenticatedRequest).user.id;

    await db
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } });

    await logAction(adminId, 'UPDATE_SETTINGS', 'Settings', key, { value });
    res.json({ message: 'Setting updated', key, value });
  } catch (err) {
    next(err);
  }
});

export default router;
