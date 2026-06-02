import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

// Simple token store (in-memory for dev; replace with Redis/DB for production)
const sessions = new Map<string, number>(); // token → userId

export function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "smartattend_salt").digest("hex");
}

export function createSession(userId: number): string {
  const token = generateToken();
  sessions.set(token, userId);
  return token;
}

export function destroySession(token: string): void {
  sessions.delete(token);
}

export function getSessionUserId(token: string): number | undefined {
  return sessions.get(token);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const userId = getSessionUserId(token);
  if (!userId) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  (req as AuthRequest).user = user;
  next();
}

export function requireRole(...roles: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const authReq = req as AuthRequest;
    if (!authReq.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!roles.includes(authReq.user.role)) {
      res.status(403).json({ error: "Forbidden: insufficient permissions" });
      return;
    }
    next();
  };
}

export interface AuthRequest extends Request {
  user: {
    id: number;
    name: string;
    email: string;
    role: "student" | "teacher" | "admin";
    avatarUrl: string | null;
    studentId: string | null;
    department: string | null;
    createdAt: Date;
    passwordHash: string;
  };
}
