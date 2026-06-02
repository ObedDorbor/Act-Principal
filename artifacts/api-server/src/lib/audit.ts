import { db, auditLogTable } from "@workspace/db";

export async function auditAction(params: {
  action: string;
  performedBy: number;
  targetType: string;
  targetId?: number;
  details?: string;
}): Promise<void> {
  try {
    await db.insert(auditLogTable).values({
      action: params.action,
      performedBy: params.performedBy,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      details: params.details ?? null,
    });
  } catch {
    // audit failures should not break the main flow
  }
}
