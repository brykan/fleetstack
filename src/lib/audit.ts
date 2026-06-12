/**
 * Append-only audit log (Phase 0.8). Used for sensitive actions: verification,
 * payments, role changes, rental creation. There is intentionally no update or
 * delete path for audit rows anywhere in the codebase.
 */
import { db } from '@/lib/db';

export async function writeAudit(entry: {
  orgId: string;
  actorId?: string | null;
  action: string;
  subjectType?: string;
  subjectId?: string;
  detail?: Record<string, unknown>;
}) {
  await db.auditLog.create({
    data: {
      orgId: entry.orgId,
      actorId: entry.actorId ?? null,
      action: entry.action,
      subjectType: entry.subjectType,
      subjectId: entry.subjectId,
      detail: entry.detail ? JSON.stringify(entry.detail) : null,
    },
  });
}
