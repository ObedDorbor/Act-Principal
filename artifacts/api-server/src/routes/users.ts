import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, ilike, or } from "drizzle-orm";
import {
  ListUsersQueryParams,
  CreateUserBody,
  GetUserParams,
  UpdateUserParams,
  UpdateUserBody,
  DeleteUserParams,
} from "@workspace/api-zod";
import { requireAuth, requireRole, hashPassword, AuthRequest } from "../lib/auth";
import { auditAction } from "../lib/audit";

const router: IRouter = Router();

// GET /users
router.get("/users", requireAuth, requireRole("admin", "teacher"), async (req, res): Promise<void> => {
  const params = ListUsersQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  let query = db.select().from(usersTable).$dynamic();

  const conditions = [];
  if (params.data.role) {
    conditions.push(eq(usersTable.role, params.data.role as "student" | "teacher" | "admin"));
  }
  if (params.data.search) {
    const s = `%${params.data.search}%`;
    conditions.push(or(ilike(usersTable.name, s), ilike(usersTable.email, s))!);
  }

  if (conditions.length > 0) {
    query = query.where(conditions.length === 1 ? conditions[0] : conditions.reduce((a, b) => a && b));
  }

  const users = await query.orderBy(usersTable.name);
  res.json(users.map(({ passwordHash: _pw, ...u }) => u));
});

// POST /users
router.post("/users", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { password, ...rest } = parsed.data;
  const [user] = await db
    .insert(usersTable)
    .values({ ...rest, passwordHash: hashPassword(password) })
    .returning();

  await auditAction({
    action: "create_user",
    performedBy: (req as AuthRequest).user.id,
    targetType: "user",
    targetId: user.id,
    details: `Created ${user.role} account for ${user.email}`,
  });

  const { passwordHash: _pw, ...safeUser } = user;
  res.status(201).json(safeUser);
});

// GET /users/:id
router.get("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const { passwordHash: _pw, ...safeUser } = user;
  res.json(safeUser);
});

// PATCH /users/:id
router.patch("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateUserBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set(body.data)
    .where(eq(usersTable.id, params.data.id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const { passwordHash: _pw, ...safeUser } = user;
  res.json(safeUser);
});

// DELETE /users/:id
router.delete("/users/:id", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const params = DeleteUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [user] = await db.delete(usersTable).where(eq(usersTable.id, params.data.id)).returning();
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  await auditAction({
    action: "delete_user",
    performedBy: (req as AuthRequest).user.id,
    targetType: "user",
    targetId: user.id,
    details: `Deleted user ${user.email}`,
  });

  res.json({ message: "User deleted" });
});

export default router;
