import { Router, type IRouter } from "express";
import { db, assignmentsTable, submissionsTable, usersTable, classesTable, classEnrollmentsTable } from "@workspace/db";
import { eq, and, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

const CreateAssignmentBody = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  classId: z.number().int(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
});

const UpdateAssignmentBody = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD").optional(),
});

const SubmitAssignmentBody = z.object({
  content: z.string().optional().default(""),
  fileUrl: z.string().optional(),
  fileName: z.string().optional(),
  fileType: z.string().optional(),
});

const GradeSubmissionBody = z.object({
  grade: z.string().min(1),
  gradeNotes: z.string().optional(),
});

router.get("/assignments", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const classId = req.query.classId ? Number(req.query.classId) : undefined;

  const subCounts = await db
    .select({ assignmentId: submissionsTable.assignmentId, count: sql<number>`count(*)::int` })
    .from(submissionsTable)
    .groupBy(submissionsTable.assignmentId);
  const countMap = new Map(subCounts.map((r) => [r.assignmentId, r.count]));

  let query = db
    .select({ a: assignmentsTable, className: classesTable.name })
    .from(assignmentsTable)
    .leftJoin(classesTable, eq(assignmentsTable.classId, classesTable.id))
    .$dynamic();

  const conditions = [];
  if (classId) conditions.push(eq(assignmentsTable.classId, classId));

  if (authUser.role === "student") {
    const enrollments = await db
      .select({ classId: classEnrollmentsTable.classId })
      .from(classEnrollmentsTable)
      .where(eq(classEnrollmentsTable.studentId, authUser.id));
    const classIds = enrollments.map((e) => e.classId);
    if (classIds.length > 0) {
      conditions.push(inArray(assignmentsTable.classId, classIds));
    } else {
      res.json([]);
      return;
    }
  }

  if (authUser.role === "teacher") {
    const teacherClasses = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(eq(classesTable.teacherId, authUser.id));
    const classIds = teacherClasses.map((c) => c.id);
    if (classIds.length > 0) {
      conditions.push(inArray(assignmentsTable.classId, classIds));
    } else {
      res.json([]);
      return;
    }
  }

  if (conditions.length > 0) {
    const combined = conditions.reduce((a, b) => and(a, b)!);
    query = query.where(combined);
  }

  const assignments = await query.orderBy(assignmentsTable.dueDate);
  res.json(
    assignments.map((r) => ({
      ...r.a,
      className: r.className ?? null,
      submissionCount: countMap.get(r.a.id) ?? 0,
      totalStudents: 0,
    })),
  );
});

router.post("/assignments", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const parsed = CreateAssignmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join(", ") });
    return;
  }

  const [assignment] = await db
    .insert(assignmentsTable)
    .values(parsed.data)
    .returning();

  res.status(201).json({ ...assignment, className: null, submissionCount: 0, totalStudents: 0 });
});

router.get("/assignments/:id", requireAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [result] = await db
    .select({ a: assignmentsTable, className: classesTable.name })
    .from(assignmentsTable)
    .leftJoin(classesTable, eq(assignmentsTable.classId, classesTable.id))
    .where(eq(assignmentsTable.id, id))
    .limit(1);

  if (!result) { res.status(404).json({ error: "Assignment not found" }); return; }

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(submissionsTable)
    .where(eq(submissionsTable.assignmentId, id));

  res.json({ ...result.a, className: result.className ?? null, submissionCount: countResult?.count ?? 0, totalStudents: 0 });
});

router.patch("/assignments/:id", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const parsed = UpdateAssignmentBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [assignment] = await db
    .update(assignmentsTable)
    .set(parsed.data)
    .where(eq(assignmentsTable.id, id))
    .returning();

  if (!assignment) { res.status(404).json({ error: "Assignment not found" }); return; }

  res.json({ ...assignment, className: null, submissionCount: 0, totalStudents: 0 });
});

router.delete("/assignments/:id", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [assignment] = await db.delete(assignmentsTable).where(eq(assignmentsTable.id, id)).returning();
  if (!assignment) { res.status(404).json({ error: "Assignment not found" }); return; }

  res.json({ message: "Assignment deleted" });
});

router.get("/assignments/:id/submissions", requireAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const authUser = (req as AuthRequest).user;

  let query = db
    .select({ s: submissionsTable, studentName: usersTable.name })
    .from(submissionsTable)
    .leftJoin(usersTable, eq(submissionsTable.studentId, usersTable.id))
    .$dynamic();

  // Students only see their own submissions
  if (authUser.role === "student") {
    query = query.where(and(eq(submissionsTable.assignmentId, id), eq(submissionsTable.studentId, authUser.id)));
  } else {
    query = query.where(eq(submissionsTable.assignmentId, id));
  }

  const submissions = await query.orderBy(submissionsTable.submittedAt);

  res.json(
    submissions.map((r) => ({
      ...r.s,
      integrityScore: r.s.integrityScore ? Number(r.s.integrityScore) : null,
      studentName: r.studentName ?? null,
    })),
  );
});

router.post("/assignments/:id/submissions", requireAuth, requireRole("student"), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid assignment id" }); return; }

  const body = SubmitAssignmentBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const authUser = (req as AuthRequest).user;

  // Check if already submitted
  const [existing] = await db
    .select()
    .from(submissionsTable)
    .where(and(eq(submissionsTable.assignmentId, id), eq(submissionsTable.studentId, authUser.id)))
    .limit(1);

  if (existing) {
    res.status(409).json({ error: "You have already submitted this assignment" });
    return;
  }

  const [submission] = await db
    .insert(submissionsTable)
    .values({
      assignmentId: id,
      studentId: authUser.id,
      content: body.data.content ?? "",
      fileUrl: body.data.fileUrl,
      fileName: body.data.fileName,
      fileType: body.data.fileType,
    })
    .returning();

  res.status(201).json({ ...submission, integrityScore: null, studentName: authUser.name });
});

// PATCH /assignments/:id/submissions/:submissionId — grade a submission (teacher/admin)
router.patch("/assignments/:id/submissions/:submissionId", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const submissionId = Number(req.params.submissionId);
  if (isNaN(submissionId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const parsed = GradeSubmissionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const authUser = (req as AuthRequest).user;
  const [submission] = await db
    .update(submissionsTable)
    .set({ grade: parsed.data.grade, gradeNotes: parsed.data.gradeNotes, gradedBy: authUser.id })
    .where(eq(submissionsTable.id, submissionId))
    .returning();

  if (!submission) { res.status(404).json({ error: "Submission not found" }); return; }

  res.json({ ...submission, integrityScore: null });
});

export default router;
