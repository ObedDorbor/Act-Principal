import { Router, type IRouter } from "express";
import { db, gradesTable, usersTable, classesTable, classEnrollmentsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

const GradeBody = z.object({
  studentId: z.number().int(),
  classId: z.number().int(),
  category: z.enum(["participation", "assignment1", "assignment2", "assignment3", "test"]),
  value: z.number().min(0).max(100),
  semester: z.string().optional(),
  notes: z.string().optional(),
});

const GradeUpdateBody = z.object({
  value: z.number().min(0).max(100),
  notes: z.string().optional(),
});

// GET /grades?classId=&studentId=
router.get("/grades", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as AuthRequest).user;
  const classId = req.query.classId ? Number(req.query.classId) : undefined;
  const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;

  // Students see only their own
  const effectiveStudentId = authUser.role === "student" ? authUser.id : studentId;

  const conditions = [];
  if (classId) conditions.push(eq(gradesTable.classId, classId));
  if (effectiveStudentId) conditions.push(eq(gradesTable.studentId, effectiveStudentId));

  let query = db
    .select({
      grade: gradesTable,
      studentName: usersTable.name,
      className: classesTable.name,
    })
    .from(gradesTable)
    .leftJoin(usersTable, eq(gradesTable.studentId, usersTable.id))
    .leftJoin(classesTable, eq(gradesTable.classId, classesTable.id))
    .$dynamic();

  if (conditions.length > 0) {
    const combined = conditions.reduce((a, b) => and(a, b)!);
    query = query.where(combined);
  }

  const rows = await query.orderBy(gradesTable.createdAt);
  res.json(
    rows.map((r) => ({
      ...r.grade,
      value: Number(r.grade.value),
      studentName: r.studentName ?? null,
      className: r.className ?? null,
    })),
  );
});

// GET /grades/class/:classId — gradebook for a class (all students × all categories)
router.get("/grades/class/:classId", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const classId = Number(req.params.classId);
  if (isNaN(classId)) {
    res.status(400).json({ error: "Invalid classId" });
    return;
  }

  // Get all enrolled students
  const enrolled = await db
    .select({ student: usersTable })
    .from(classEnrollmentsTable)
    .leftJoin(usersTable, eq(classEnrollmentsTable.studentId, usersTable.id))
    .where(eq(classEnrollmentsTable.classId, classId));

  // Get all grades for this class
  const grades = await db
    .select()
    .from(gradesTable)
    .where(eq(gradesTable.classId, classId));

  const gradeMap = new Map<string, number>();
  for (const g of grades) {
    gradeMap.set(`${g.studentId}:${g.category}`, Number(g.value));
  }
  const gradeIdMap = new Map<string, number>();
  for (const g of grades) {
    gradeIdMap.set(`${g.studentId}:${g.category}`, g.id);
  }

  const rows = enrolled.map((e) => {
    const s = e.student!;
    return {
      studentId: s.id,
      studentName: s.name,
      studentSchoolId: s.studentId,
      participation: gradeMap.get(`${s.id}:participation`) ?? null,
      assignment1: gradeMap.get(`${s.id}:assignment1`) ?? null,
      assignment2: gradeMap.get(`${s.id}:assignment2`) ?? null,
      assignment3: gradeMap.get(`${s.id}:assignment3`) ?? null,
      test: gradeMap.get(`${s.id}:test`) ?? null,
      ids: {
        participation: gradeIdMap.get(`${s.id}:participation`) ?? null,
        assignment1: gradeIdMap.get(`${s.id}:assignment1`) ?? null,
        assignment2: gradeIdMap.get(`${s.id}:assignment2`) ?? null,
        assignment3: gradeIdMap.get(`${s.id}:assignment3`) ?? null,
        test: gradeIdMap.get(`${s.id}:test`) ?? null,
      },
    };
  });

  res.json(rows);
});

// POST /grades
router.post("/grades", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const parsed = GradeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;
  const { value, ...rest } = parsed.data;

  // Upsert: delete existing grade for same student/class/category then insert
  await db
    .delete(gradesTable)
    .where(
      and(
        eq(gradesTable.studentId, rest.studentId),
        eq(gradesTable.classId, rest.classId),
        eq(gradesTable.category, rest.category),
      ),
    );

  const [grade] = await db
    .insert(gradesTable)
    .values({
      ...rest,
      value: value.toFixed(2),
      gradedBy: authUser.id,
      semester: rest.semester ?? "Fall 2025",
    })
    .returning();

  res.status(201).json({ ...grade, value: Number(grade.value) });
});

// PUT /grades/:id
router.put("/grades/:id", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const parsed = GradeUpdateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [grade] = await db
    .update(gradesTable)
    .set({ value: parsed.data.value.toFixed(2), notes: parsed.data.notes })
    .where(eq(gradesTable.id, id))
    .returning();

  if (!grade) {
    res.status(404).json({ error: "Grade not found" });
    return;
  }

  res.json({ ...grade, value: Number(grade.value) });
});

export default router;
