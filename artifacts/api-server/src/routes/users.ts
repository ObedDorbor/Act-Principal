import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, requireRole, hashPassword, AuthRequest } from "../lib/auth";
import { auditAction } from "../lib/audit";

const router: IRouter = Router();

const CreateUserBody = z.object({
  name: z.string().min(1),
  role: z.enum(["student", "teacher", "admin"]),
  password: z.string().min(4),
  email: z.string().email().optional(),
  studentId: z.string().optional(),
  department: z.string().optional(),
});

const ProfileUpdateBody = z.object({
  name: z.string().min(1).optional(),
  nickname: z.string().optional(),
  pronouns: z.string().optional(),
  avatarUrl: z.string().optional(),
  department: z.string().optional(),
});

const PasswordChangeBody = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(4),
});

// GET /users
router.get("/users", requireAuth, requireRole("admin", "teacher"), async (req, res): Promise<void> => {
  const role = req.query.role as string | undefined;
  const search = req.query.search as string | undefined;

  let query = db.select().from(usersTable).$dynamic();

  const conditions = [];
  if (role) conditions.push(eq(usersTable.role, role as "student" | "teacher" | "admin"));
  if (search) {
    const s = `%${search}%`;
    conditions.push(or(ilike(usersTable.name, s), ilike(usersTable.studentId, s))!);
  }

  if (conditions.length > 0) {
    const combined = conditions.reduce((a, b) => or(a, b)!);
    query = query.where(combined);
  }

  const users = await query.orderBy(usersTable.name);
  res.json(users.map(({ passwordHash: _pw, ...u }) => u));
});

// POST /users — admin only
router.post("/users", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { password, ...rest } = parsed.data;

  // Validate: teachers must have email, students must have studentId
  if (rest.role === "teacher" && !rest.email) {
    res.status(400).json({ error: "Teachers must have an email address" });
    return;
  }
  if (rest.role === "student" && !rest.studentId) {
    res.status(400).json({ error: "Students must have a student ID" });
    return;
  }

  try {
    const [user] = await db
      .insert(usersTable)
      .values({ ...rest, passwordHash: hashPassword(password) })
      .returning();

    await auditAction({
      action: "create_user",
      performedBy: (req as AuthRequest).user.id,
      targetType: "user",
      targetId: user.id,
      details: `Created ${user.role} account: ${user.name}`,
    });

    const { passwordHash: _pw, ...safeUser } = user;
    res.status(201).json(safeUser);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("unique")) {
      res.status(409).json({ error: "Email or Student ID already exists" });
    } else {
      res.status(500).json({ error: "Failed to create user" });
    }
  }
});

// GET /users/:id
router.get("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const { passwordHash: _pw, ...safeUser } = user;
  res.json(safeUser);
});

// PATCH /users/:id/profile — any authenticated user can update their OWN profile
router.patch("/users/:id/profile", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  // Users can only update their own profile; admins can update anyone
  if (authUser.id !== id && authUser.role !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const parsed = ProfileUpdateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set(parsed.data)
    .where(eq(usersTable.id, id))
    .returning();

  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const { passwordHash: _pw, ...safeUser } = user;
  res.json(safeUser);
});

// POST /users/:id/change-password
router.post("/users/:id/change-password", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  if (authUser.id !== id && authUser.role !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const parsed = PasswordChangeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  // Admins can bypass current password check
  if (authUser.role !== "admin" && user.passwordHash !== hashPassword(parsed.data.currentPassword)) {
    res.status(401).json({ error: "Current password is incorrect" });
    return;
  }

  await db
    .update(usersTable)
    .set({ passwordHash: hashPassword(parsed.data.newPassword) })
    .where(eq(usersTable.id, id));

  res.json({ message: "Password updated" });
});

// DELETE /users/:id — admin only
router.delete("/users/:id", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [user] = await db.delete(usersTable).where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  await auditAction({
    action: "delete_user",
    performedBy: (req as AuthRequest).user.id,
    targetType: "user",
    targetId: user.id,
    details: `Deleted user ${user.name}`,
  });

  res.json({ message: "User deleted" });
});

export default router;
