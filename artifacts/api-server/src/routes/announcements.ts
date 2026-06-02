import { Router, type IRouter } from "express";
import { db, announcementsTable, usersTable } from "@workspace/db";
import { eq, or, desc } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

const AnnouncementBody = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1),
  targetRole: z.enum(["student", "teacher", "all"]).optional().default("all"),
  type: z.enum(["general", "quiz", "test", "assignment", "meeting"]).optional().default("general"),
  classId: z.number().int().optional(),
});

// GET /announcements — filtered by the current user's role
router.get("/announcements", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;

  const all = await db
    .select({ announcement: announcementsTable, authorName: usersTable.name })
    .from(announcementsTable)
    .leftJoin(usersTable, eq(announcementsTable.authorId, usersTable.id))
    .orderBy(desc(announcementsTable.createdAt));

  const filtered = all.filter((row) => {
    const target = row.announcement.targetRole;
    if (target === "all") return true;
    if (target === "student" && authUser.role === "student") return true;
    if (target === "teacher" && (authUser.role === "teacher" || authUser.role === "admin")) return true;
    if (authUser.role === "admin") return true;
    return false;
  });

  res.json(filtered.map((r) => ({ ...r.announcement, authorName: r.authorName ?? null })));
});

// POST /announcements — teacher or admin
router.post("/announcements", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const parsed = AnnouncementBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [announcement] = await db
    .insert(announcementsTable)
    .values({
      ...parsed.data,
      authorId: authUser.id,
    })
    .returning();

  res.status(201).json({ ...announcement, authorName: authUser.name });
});

// DELETE /announcements/:id
router.delete("/announcements/:id", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const id = Number(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [announcement] = await db
    .delete(announcementsTable)
    .where(eq(announcementsTable.id, id))
    .returning();

  if (!announcement) {
    res.status(404).json({ error: "Announcement not found" });
    return;
  }

  res.json({ message: "Deleted" });
});

export default router;
