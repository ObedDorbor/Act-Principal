import { Router, type IRouter } from "express";
import { db, assignmentsTable, submissionsTable, usersTable, classesTable, classEnrollmentsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import {
  ListAssignmentsQueryParams,
  CreateAssignmentBody,
  GetAssignmentParams,
  UpdateAssignmentParams,
  UpdateAssignmentBody,
  DeleteAssignmentParams,
  ListSubmissionsParams,
  SubmitAssignmentParams,
  SubmitAssignmentBody,
} from "@workspace/api-zod";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/assignments", requireAuth, async (req, res): Promise<void> => {
  const params = ListAssignmentsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;

  // Get submission counts per assignment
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
  if (params.data.classId) conditions.push(eq(assignmentsTable.classId, params.data.classId));

  // Students see only assignments for their enrolled classes
  if (authUser.role === "student") {
    const enrollments = await db
      .select({ classId: classEnrollmentsTable.classId })
      .from(classEnrollmentsTable)
      .where(eq(classEnrollmentsTable.studentId, authUser.id));
    const classIds = enrollments.map((e) => e.classId);
    if (classIds.length > 0) {
      conditions.push(sql`${assignmentsTable.classId} = ANY(${classIds})`);
    }
  }

  // Teachers see only their classes
  if (authUser.role === "teacher") {
    const teacherClasses = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(eq(classesTable.teacherId, authUser.id));
    const classIds = teacherClasses.map((c) => c.id);
    if (classIds.length > 0) {
      conditions.push(sql`${assignmentsTable.classId} = ANY(${classIds})`);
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
      totalStudents: 0, // simplified
    })),
  );
});

router.post("/assignments", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const parsed = CreateAssignmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { dueDate: rawDueDate, ...restAssignment } = parsed.data;
  const dueDate = rawDueDate instanceof Date ? rawDueDate.toISOString().split("T")[0]! : String(rawDueDate);
  const [assignment] = await db.insert(assignmentsTable).values({ ...restAssignment, dueDate }).returning();
  res.status(201).json({ ...assignment, className: null, submissionCount: 0, totalStudents: 0 });
});

router.get("/assignments/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetAssignmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [result] = await db
    .select({ a: assignmentsTable, className: classesTable.name })
    .from(assignmentsTable)
    .leftJoin(classesTable, eq(assignmentsTable.classId, classesTable.id))
    .where(eq(assignmentsTable.id, params.data.id))
    .limit(1);

  if (!result) {
    res.status(404).json({ error: "Assignment not found" });
    return;
  }

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(submissionsTable)
    .where(eq(submissionsTable.assignmentId, params.data.id));

  res.json({ ...result.a, className: result.className ?? null, submissionCount: countResult?.count ?? 0, totalStudents: 0 });
});

router.patch("/assignments/:id", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const params = UpdateAssignmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateAssignmentBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const { dueDate: rawUpdateDueDate, ...restUpdate } = body.data;
  const updateDueDate = rawUpdateDueDate instanceof Date ? rawUpdateDueDate.toISOString().split("T")[0]! : (rawUpdateDueDate ? String(rawUpdateDueDate) : undefined);
  const [assignment] = await db
    .update(assignmentsTable)
    .set({ ...restUpdate, ...(updateDueDate ? { dueDate: updateDueDate } : {}) })
    .where(eq(assignmentsTable.id, params.data.id))
    .returning();

  if (!assignment) {
    res.status(404).json({ error: "Assignment not found" });
    return;
  }

  res.json({ ...assignment, className: null, submissionCount: 0, totalStudents: 0 });
});

router.delete("/assignments/:id", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const params = DeleteAssignmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [assignment] = await db.delete(assignmentsTable).where(eq(assignmentsTable.id, params.data.id)).returning();
  if (!assignment) {
    res.status(404).json({ error: "Assignment not found" });
    return;
  }

  res.json({ message: "Assignment deleted" });
});

router.get("/assignments/:id/submissions", requireAuth, async (req, res): Promise<void> => {
  const params = ListSubmissionsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const submissions = await db
    .select({ s: submissionsTable, studentName: usersTable.name })
    .from(submissionsTable)
    .leftJoin(usersTable, eq(submissionsTable.studentId, usersTable.id))
    .where(eq(submissionsTable.assignmentId, params.data.id))
    .orderBy(submissionsTable.submittedAt);

  res.json(
    submissions.map((r) => ({
      ...r.s,
      integrityScore: r.s.integrityScore ? Number(r.s.integrityScore) : null,
      studentName: r.studentName ?? null,
    })),
  );
});

router.post("/assignments/:id/submissions", requireAuth, requireRole("student"), async (req, res): Promise<void> => {
  const params = SubmitAssignmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SubmitAssignmentBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;
  const [submission] = await db
    .insert(submissionsTable)
    .values({ assignmentId: params.data.id, studentId: body.data.studentId || authUser.id, content: body.data.content })
    .returning();

  res.status(201).json({ ...submission, integrityScore: null, studentName: authUser.name });
});

export default router;
