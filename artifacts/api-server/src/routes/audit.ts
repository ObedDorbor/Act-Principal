import { Router, type IRouter } from "express";
import { db, auditLogTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { ListAuditLogQueryParams } from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";

const router: IRouter = Router();

router.get("/audit-log", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const params = ListAuditLogQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const limit = params.data.limit ?? 50;

  const entries = await db
    .select({ entry: auditLogTable, performedByName: usersTable.name })
    .from(auditLogTable)
    .leftJoin(usersTable, eq(auditLogTable.performedBy, usersTable.id))
    .orderBy(desc(auditLogTable.createdAt))
    .limit(limit);

  res.json(
    entries.map((r) => ({
      ...r.entry,
      performedByName: r.performedByName ?? null,
    })),
  );
});

export default router;
