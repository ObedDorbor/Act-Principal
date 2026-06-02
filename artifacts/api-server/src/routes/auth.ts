import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { hashPassword, createSession, destroySession, requireAuth, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

const LoginBody = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "identifier and password are required" });
    return;
  }

  const { identifier, password } = parsed.data;

  // Try email first, then studentId
  const [user] = await db
    .select()
    .from(usersTable)
    .where(or(eq(usersTable.email, identifier), eq(usersTable.studentId, identifier)))
    .limit(1);

  if (!user || user.passwordHash !== hashPassword(password)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = createSession(user.id);
  const { passwordHash: _pw, ...safeUser } = user;

  res.json({ user: safeUser, token });
});

router.post("/auth/logout", (req, res): void => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (token) destroySession(token);
  res.json({ message: "Logged out successfully" });
});

router.get("/auth/me", requireAuth, (req, res): void => {
  const { passwordHash: _pw, ...safeUser } = (req as AuthRequest).user;
  res.json(safeUser);
});

export default router;
