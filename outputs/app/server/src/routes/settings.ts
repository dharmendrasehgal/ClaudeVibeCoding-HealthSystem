import { Router, Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../lib/db';
import { settings } from '../db/schema';

const router = Router();

// ── GET /api/settings — public, no auth ──────────────────────────────────────

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await db.select().from(settings);
    const result: Record<string, string> = {};
    for (const row of rows) {
      result[row.key] = row.value;
    }
    if (!result['clinic_name']) result['clinic_name'] = 'My Clinic';
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
