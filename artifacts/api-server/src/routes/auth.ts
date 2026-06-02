import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { LoginBody } from "@workspace/api-zod";
import { hashPassword, createSession, destroySession, requireAuth, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email, password } = parsed.data;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);

  if (!user || user.passwordHash !== hashPassword(password)) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = createSession(user.id);
  const { passwordHash: _pw, ...safeUser } = user;

  res.json({
    user: safeUser,
    token,
  });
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
