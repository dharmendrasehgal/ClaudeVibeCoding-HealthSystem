import { db } from './db';
import { auditLogs } from '../db/schema';

export async function logAction(
  userId: string,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: object,
): Promise<void> {
  await db.insert(auditLogs).values({
    userId,
    action,
    entityType,
    entityId,
    metadata: metadata ?? null,
  });
}
