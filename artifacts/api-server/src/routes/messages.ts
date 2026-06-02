import { Router, type IRouter } from "express";
import { db, messagesTable, usersTable } from "@workspace/db";
import { eq, or, and, desc } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

const SendMessageBody = z.object({
  toUserId: z.number().int(),
  subject: z.string().min(1).max(200),
  body: z.string().min(1),
  parentId: z.number().int().optional(),
});

// GET /messages/inbox
router.get("/messages/inbox", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;

  const rows = await db
    .select({
      message: messagesTable,
      fromName: usersTable.name,
    })
    .from(messagesTable)
    .leftJoin(usersTable, eq(messagesTable.fromUserId, usersTable.id))
    .where(eq(messagesTable.toUserId, authUser.id))
    .orderBy(desc(messagesTable.createdAt));

  res.json(rows.map((r) => ({ ...r.message, fromName: r.fromName ?? null })));
});

// GET /messages/sent
router.get("/messages/sent", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;

  const rows = await db
    .select({
      message: messagesTable,
      toName: usersTable.name,
    })
    .from(messagesTable)
    .leftJoin(usersTable, eq(messagesTable.toUserId, usersTable.id))
    .where(eq(messagesTable.fromUserId, authUser.id))
    .orderBy(desc(messagesTable.createdAt));

  res.json(rows.map((r) => ({ ...r.message, toName: r.toName ?? null })));
});

// GET /messages/contacts — list users the current user can message
router.get("/messages/contacts", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;

  let rows;
  if (authUser.role === "student") {
    // Students can message teachers (and admin)
    rows = await db
      .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role, email: usersTable.email })
      .from(usersTable)
      .where(or(eq(usersTable.role, "teacher"), eq(usersTable.role, "admin")));
  } else if (authUser.role === "teacher") {
    // Teachers can message students and admin
    rows = await db
      .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role, email: usersTable.email, studentId: usersTable.studentId })
      .from(usersTable)
      .where(or(eq(usersTable.role, "student"), eq(usersTable.role, "admin")));
  } else {
    // Admin can message everyone
    rows = await db
      .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role, email: usersTable.email, studentId: usersTable.studentId })
      .from(usersTable);
  }

  res.json(rows.filter((r) => r.id !== authUser.id));
});

// POST /messages
router.post("/messages", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const parsed = SendMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [message] = await db
    .insert(messagesTable)
    .values({
      fromUserId: authUser.id,
      toUserId: parsed.data.toUserId,
      subject: parsed.data.subject,
      body: parsed.data.body,
      parentId: parsed.data.parentId,
    })
    .returning();

  res.status(201).json({ ...message, fromName: authUser.name });
});

// PATCH /messages/:id/read
router.patch("/messages/:id/read", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const id = Number(req.params.id);

  const [message] = await db
    .update(messagesTable)
    .set({ read: true })
    .where(and(eq(messagesTable.id, id), eq(messagesTable.toUserId, authUser.id)))
    .returning();

  if (!message) {
    res.status(404).json({ error: "Message not found" });
    return;
  }

  res.json(message);
});

export default router;
