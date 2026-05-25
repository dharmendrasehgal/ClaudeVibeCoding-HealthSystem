import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';

import { db } from '../lib/db';
import { users, patientProfiles, doctorProfiles, notes } from '../db/schema';
import { Role } from '../types/prisma-enums';
import { authenticate, AuthenticatedRequest } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { logAction } from '../lib/audit';

const router = Router();

router.use(authenticate);
router.use(authorize(Role.ASSISTANT));

// ── Schemas ───────────────────────────────────────────────────────────────────

const replySchema = z.object({ content: z.string().min(1) });

// ── GET /api/assistant/notes ──────────────────────────────────────────────────

router.get('/notes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const author = db.select({ id: users.id, email: users.email, role: users.role }).from(users).as('author');
    const patient = db.select({ id: users.id, email: users.email }).from(users).as('patient');

    const result = await db
      .select({
        id: notes.id,
        content: notes.content,
        type: notes.type,
        createdAt: notes.createdAt,
        authorEmail: author.email,
        authorRole: author.role,
        patientEmail: patient.email,
        patientProfile: patientProfiles,
      })
      .from(notes)
      .innerJoin(author, eq(notes.authorId, author.id))
      .innerJoin(patient, eq(notes.patientId, patient.id))
      .leftJoin(patientProfiles, eq(patientProfiles.userId, notes.patientId))
      .orderBy(notes.createdAt);

    res.json({ notes: result });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/assistant/notes/:noteId/reply ───────────────────────────────────

router.post('/notes/:noteId/reply', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assistantId = (req as AuthenticatedRequest).user.id;
    const { noteId } = req.params;
    const { content } = replySchema.parse(req.body);

    const [parentNote] = await db
      .select()
      .from(notes)
      .where(eq(notes.id, noteId))
      .limit(1);

    if (!parentNote) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    const [note] = await db
      .insert(notes)
      .values({
        authorId: assistantId,
        patientId: parentNote.patientId,
        content,
        type: 'ASSISTANT_REPLY',
      })
      .returning();

    await logAction(assistantId, 'ASSISTANT_REPLY', 'Note', note.id, { patientId: parentNote.patientId, parentNoteId: noteId });
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/assistant/notes/:noteId/question ────────────────────────────────

router.post('/notes/:noteId/question', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assistantId = (req as AuthenticatedRequest).user.id;
    const { noteId } = req.params;
    const { content } = replySchema.parse(req.body);

    const [parentNote] = await db
      .select()
      .from(notes)
      .where(eq(notes.id, noteId))
      .limit(1);

    if (!parentNote) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    const [note] = await db
      .insert(notes)
      .values({
        authorId: assistantId,
        patientId: parentNote.patientId,
        content,
        type: 'QUESTION',
      })
      .returning();

    await logAction(assistantId, 'ASK_QUESTION', 'Note', note.id, { patientId: parentNote.patientId, parentNoteId: noteId });
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

export default router;
