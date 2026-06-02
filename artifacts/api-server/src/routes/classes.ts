import { Router, type IRouter } from "express";
import { db, classesTable, classEnrollmentsTable, usersTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import {
  ListClassesQueryParams,
  CreateClassBody,
  GetClassParams,
  UpdateClassParams,
  UpdateClassBody,
  DeleteClassParams,
  GetClassStudentsParams,
  GetClassSeatingParams,
} from "@workspace/api-zod";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth";
import { auditAction } from "../lib/audit";

const router: IRouter = Router();

router.get("/classes", requireAuth, async (req, res): Promise<void> => {
  const params = ListClassesQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;

  // Count students per class
  const studentCounts = await db
    .select({ classId: classEnrollmentsTable.classId, count: sql<number>`count(*)::int` })
    .from(classEnrollmentsTable)
    .groupBy(classEnrollmentsTable.classId);

  const countMap = new Map(studentCounts.map((r) => [r.classId, r.count]));

  let whereClause: Parameters<typeof db.select>[0] | undefined;

  // Teachers only see their classes; students only see enrolled classes
  let classes;
  if (authUser.role === "teacher") {
    classes = await db
      .select({ classes: classesTable, teacherName: usersTable.name })
      .from(classesTable)
      .leftJoin(usersTable, eq(classesTable.teacherId, usersTable.id))
      .where(eq(classesTable.teacherId, authUser.id));
  } else if (authUser.role === "student") {
    classes = await db
      .select({ classes: classesTable, teacherName: usersTable.name })
      .from(classesTable)
      .leftJoin(usersTable, eq(classesTable.teacherId, usersTable.id))
      .innerJoin(
        classEnrollmentsTable,
        and(
          eq(classEnrollmentsTable.classId, classesTable.id),
          eq(classEnrollmentsTable.studentId, authUser.id),
        ),
      );
  } else {
    // Admin or filtered by teacherId
    const q = db
      .select({ classes: classesTable, teacherName: usersTable.name })
      .from(classesTable)
      .leftJoin(usersTable, eq(classesTable.teacherId, usersTable.id))
      .$dynamic();

    if (params.data.teacherId) {
      classes = await q.where(eq(classesTable.teacherId, params.data.teacherId));
    } else {
      classes = await q;
    }
  }

  res.json(
    classes.map((r) => ({
      ...r.classes,
      teacherName: r.teacherName ?? null,
      studentCount: countMap.get(r.classes.id) ?? 0,
    })),
  );
});

router.post("/classes", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const parsed = CreateClassBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [cls] = await db.insert(classesTable).values(parsed.data).returning();
  await auditAction({
    action: "create_class",
    performedBy: (req as AuthRequest).user.id,
    targetType: "class",
    targetId: cls.id,
    details: `Created class: ${cls.name}`,
  });
  res.status(201).json({ ...cls, teacherName: null, studentCount: 0 });
});

router.get("/classes/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [result] = await db
    .select({ classes: classesTable, teacherName: usersTable.name })
    .from(classesTable)
    .leftJoin(usersTable, eq(classesTable.teacherId, usersTable.id))
    .where(eq(classesTable.id, params.data.id))
    .limit(1);

  if (!result) {
    res.status(404).json({ error: "Class not found" });
    return;
  }

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(classEnrollmentsTable)
    .where(eq(classEnrollmentsTable.classId, params.data.id));

  res.json({
    ...result.classes,
    teacherName: result.teacherName ?? null,
    studentCount: countResult?.count ?? 0,
  });
});

router.patch("/classes/:id", requireAuth, requireRole("admin", "teacher"), async (req, res): Promise<void> => {
  const params = UpdateClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateClassBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [cls] = await db.update(classesTable).set(body.data).where(eq(classesTable.id, params.data.id)).returning();
  if (!cls) {
    res.status(404).json({ error: "Class not found" });
    return;
  }

  res.json({ ...cls, teacherName: null, studentCount: 0 });
});

router.delete("/classes/:id", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const params = DeleteClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [cls] = await db.delete(classesTable).where(eq(classesTable.id, params.data.id)).returning();
  if (!cls) {
    res.status(404).json({ error: "Class not found" });
    return;
  }

  await auditAction({
    action: "delete_class",
    performedBy: (req as AuthRequest).user.id,
    targetType: "class",
    targetId: cls.id,
    details: `Deleted class: ${cls.name}`,
  });

  res.json({ message: "Class deleted" });
});

router.get("/classes/:id/students", requireAuth, async (req, res): Promise<void> => {
  const params = GetClassStudentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const students = await db
    .select({ user: usersTable })
    .from(usersTable)
    .innerJoin(classEnrollmentsTable, eq(classEnrollmentsTable.studentId, usersTable.id))
    .where(eq(classEnrollmentsTable.classId, params.data.id));

  res.json(students.map((s) => { const { passwordHash: _pw, ...u } = s.user; return u; }));
});

router.get("/classes/:id/seating", requireAuth, async (req, res): Promise<void> => {
  const params = GetClassSeatingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const today = new Date().toISOString().split("T")[0];

  // Get all enrolled students
  const students = await db
    .select({ user: usersTable })
    .from(usersTable)
    .innerJoin(classEnrollmentsTable, eq(classEnrollmentsTable.studentId, usersTable.id))
    .where(eq(classEnrollmentsTable.classId, params.data.id));

  // Get today's attendance for this class
  const { attendanceTable } = await import("@workspace/db");
  const todayAttendance = await db
    .select()
    .from(attendanceTable)
    .where(and(eq(attendanceTable.classId, params.data.id), eq(attendanceTable.date, today)));

  const attendanceMap = new Map(todayAttendance.map((a) => [a.studentId, a]));

  // Assign seats in grid layout (4 columns)
  const cols = 4;
  const seats = students.map((s, i) => {
    const row = Math.floor(i / cols) + 1;
    const col = (i % cols) + 1;
    const att = attendanceMap.get(s.user.id);
    return {
      row,
      col,
      studentId: s.user.id,
      studentName: s.user.name,
      status: att ? att.status : "unmarked",
      attendanceId: att ? att.id : null,
    };
  });

  res.json(seats);
});

export default router;
