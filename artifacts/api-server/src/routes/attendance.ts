import { Router, type IRouter } from "express";
import { db, attendanceTable, excuseNotesTable, usersTable, classesTable, classEnrollmentsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import {
  ListAttendanceQueryParams,
  MarkAttendanceBody,
  BulkMarkAttendanceBody,
  UpdateAttendanceParams,
  UpdateAttendanceBody,
  GetStudentAttendanceSummaryParams,
  GetChronicAbsenceAlertsQueryParams,
  GetTodayScheduleQueryParams,
  ListExcuseNotesQueryParams,
  SubmitExcuseNoteBody,
  ReviewExcuseNoteParams,
  ReviewExcuseNoteBody,
} from "@workspace/api-zod";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth";
import { auditAction } from "../lib/audit";

const router: IRouter = Router();

// GET /attendance
router.get("/attendance", requireAuth, async (req, res): Promise<void> => {
  const params = ListAttendanceQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { classId, studentId, date: rawQueryDate, status } = params.data;
  const date = rawQueryDate instanceof Date ? rawQueryDate.toISOString().split("T")[0]! : (rawQueryDate ? String(rawQueryDate) : undefined);
  const authUser = (req as AuthRequest).user;

  let query = db
    .select({
      attendance: attendanceTable,
      studentName: usersTable.name,
      className: classesTable.name,
    })
    .from(attendanceTable)
    .leftJoin(usersTable, eq(attendanceTable.studentId, usersTable.id))
    .leftJoin(classesTable, eq(attendanceTable.classId, classesTable.id))
    .$dynamic();

  const conditions = [];
  if (classId) conditions.push(eq(attendanceTable.classId, classId));
  if (studentId) conditions.push(eq(attendanceTable.studentId, studentId));
  if (date) conditions.push(eq(attendanceTable.date, date));
  if (status) conditions.push(eq(attendanceTable.status, status as "present" | "absent" | "late" | "excused"));

  // Students can only see their own
  if (authUser.role === "student") {
    conditions.push(eq(attendanceTable.studentId, authUser.id));
  }

  if (conditions.length > 0) {
    const combined = conditions.reduce((a, b) => and(a, b)!);
    query = query.where(combined);
  }

  const records = await query.orderBy(attendanceTable.date);
  res.json(
    records.map((r) => ({
      ...r.attendance,
      studentName: r.studentName ?? null,
      className: r.className ?? null,
    })),
  );
});

// POST /attendance
router.post("/attendance", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const parsed = MarkAttendanceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { date: rawAttDate, ...restAtt } = parsed.data;
  const attDate = rawAttDate instanceof Date ? rawAttDate.toISOString().split("T")[0]! : String(rawAttDate);
  const [record] = await db.insert(attendanceTable).values({ ...restAtt, date: attDate }).returning();
  res.status(201).json({ ...record, studentName: null, className: null });
});

// POST /attendance/bulk
router.post("/attendance/bulk", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const parsed = BulkMarkAttendanceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { classId, date: rawDate, entries } = parsed.data;
  const date = rawDate instanceof Date ? rawDate.toISOString().split("T")[0]! : String(rawDate);
  const authUser = (req as AuthRequest).user;

  const records = [];
  for (const entry of entries) {
    // Upsert: delete existing then insert
    await db
      .delete(attendanceTable)
      .where(
        and(
          eq(attendanceTable.studentId, entry.studentId),
          eq(attendanceTable.classId, classId),
          eq(attendanceTable.date, date),
        ),
      );

    const [record] = await db
      .insert(attendanceTable)
      .values({
        studentId: entry.studentId,
        classId,
        date,
        status: entry.status,
        overriddenBy: authUser.id,
      })
      .returning();
    records.push({ ...record, studentName: null, className: null });
  }

  await auditAction({
    action: "bulk_mark_attendance",
    performedBy: authUser.id,
    targetType: "class",
    targetId: classId,
    details: `Marked attendance for ${entries.length} students on ${date}`,
  });

  res.status(201).json(records);
});

// PATCH /attendance/:id
router.patch("/attendance/:id", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const params = UpdateAttendanceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateAttendanceBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;
  const [record] = await db
    .update(attendanceTable)
    .set({ ...body.data, overriddenBy: authUser.id })
    .where(eq(attendanceTable.id, params.data.id))
    .returning();

  if (!record) {
    res.status(404).json({ error: "Attendance record not found" });
    return;
  }

  await auditAction({
    action: "override_attendance",
    performedBy: authUser.id,
    targetType: "attendance",
    targetId: record.id,
    details: `Changed status to ${record.status}`,
  });

  res.json({ ...record, studentName: null, className: null });
});

// GET /attendance/student/:studentId/summary
router.get("/attendance/student/:studentId/summary", requireAuth, async (req, res): Promise<void> => {
  const params = GetStudentAttendanceSummaryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [student] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.studentId)).limit(1);
  if (!student) {
    res.status(404).json({ error: "Student not found" });
    return;
  }

  const records = await db
    .select()
    .from(attendanceTable)
    .where(eq(attendanceTable.studentId, params.data.studentId));

  const total = records.length;
  const attended = records.filter((r) => r.status === "present" || r.status === "late").length;
  const absent = records.filter((r) => r.status === "absent").length;
  const late = records.filter((r) => r.status === "late").length;
  const excused = records.filter((r) => r.status === "excused").length;
  const percentage = total > 0 ? Math.round((attended / total) * 100) : 100;
  const status = percentage >= 90 ? "good" : percentage >= 75 ? "warning" : "critical";

  res.json({
    studentId: params.data.studentId,
    studentName: student.name,
    totalClasses: total,
    attended,
    absent,
    late,
    excused,
    percentage,
    status,
  });
});

// GET /attendance/alerts/chronic-absences
router.get("/attendance/alerts/chronic-absences", requireAuth, async (req, res): Promise<void> => {
  const params = GetChronicAbsenceAlertsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;

  // Get students from enrolled classes
  let enrolledStudentIds: number[] = [];
  if (authUser.role === "teacher") {
    const teacherClasses = await db
      .select()
      .from(classesTable)
      .where(eq(classesTable.teacherId, authUser.id));
    const classIds = teacherClasses.map((c) => c.id);
    if (classIds.length > 0) {
      const enrollments = await db
        .select()
        .from(classEnrollmentsTable)
        .where(sql`${classEnrollmentsTable.classId} = ANY(${classIds})`);
      enrolledStudentIds = [...new Set(enrollments.map((e) => e.studentId))];
    }
  }

  const allStudents = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.role, "student"));

  const students = authUser.role === "teacher"
    ? allStudents.filter((s) => enrolledStudentIds.includes(s.id))
    : allStudents;

  const alerts = [];
  for (const student of students) {
    const records = await db
      .select()
      .from(attendanceTable)
      .where(eq(attendanceTable.studentId, student.id));

    if (records.length === 0) continue;

    const attended = records.filter((r) => r.status === "present" || r.status === "late").length;
    const pct = Math.round((attended / records.length) * 100);
    const absentCount = records.filter((r) => r.status === "absent").length;

    if (pct < 90) {
      // Find first class for this student
      const [enrollment] = await db
        .select({ classId: classEnrollmentsTable.classId, className: classesTable.name })
        .from(classEnrollmentsTable)
        .innerJoin(classesTable, eq(classEnrollmentsTable.classId, classesTable.id))
        .where(eq(classEnrollmentsTable.studentId, student.id))
        .limit(1);

      alerts.push({
        studentId: student.id,
        studentName: student.name,
        attendancePercentage: pct,
        absentCount,
        classId: enrollment?.classId ?? 0,
        className: enrollment?.className ?? "Unknown",
        severity: pct < 75 ? "critical" : "warning",
      });
    }
  }

  res.json(alerts);
});

// GET /attendance/today/schedule
router.get("/attendance/today/schedule", requireAuth, async (req, res): Promise<void> => {
  const params = GetTodayScheduleQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;
  const targetStudentId = params.data.studentId ?? authUser.id;
  const today = new Date().toISOString().split("T")[0];

  // Get enrolled classes for student
  const classes = await db
    .select({ cls: classesTable, teacherName: usersTable.name })
    .from(classesTable)
    .leftJoin(usersTable, eq(classesTable.teacherId, usersTable.id))
    .innerJoin(
      classEnrollmentsTable,
      and(
        eq(classEnrollmentsTable.classId, classesTable.id),
        eq(classEnrollmentsTable.studentId, targetStudentId),
      ),
    );

  // Get today's attendance
  const todayAttendance = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.studentId, targetStudentId),
        eq(attendanceTable.date, today),
      ),
    );

  const attMap = new Map(todayAttendance.map((a) => [a.classId, a.status]));
  const now = new Date();
  const currentHour = now.getHours();

  const schedule = classes.map((r, i) => {
    const hour = 8 + i; // Mock schedule: classes start at 8am
    const timeStr = `${hour}:00 - ${hour + 1}:00`;
    const existingStatus = attMap.get(r.cls.id) as string | undefined;

    let status: string;
    if (existingStatus) {
      status = existingStatus;
    } else if (currentHour === hour) {
      status = "ongoing";
    } else if (currentHour > hour) {
      status = "absent"; // passed without record
    } else {
      status = "upcoming";
    }

    return {
      classId: r.cls.id,
      className: r.cls.name,
      subject: r.cls.subject,
      time: r.cls.schedule ?? timeStr,
      room: r.cls.room ?? null,
      status,
      teacherName: r.teacherName ?? null,
    };
  });

  res.json(schedule);
});

// ── Excuse Notes ──────────────────────────────────────────────────────────────

router.get("/excuse-notes", requireAuth, async (req, res): Promise<void> => {
  const params = ListExcuseNotesQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;
  const conditions = [];
  if (params.data.studentId) conditions.push(eq(excuseNotesTable.studentId, params.data.studentId));
  if (params.data.status) conditions.push(eq(excuseNotesTable.status, params.data.status as "pending" | "approved" | "rejected"));
  if (authUser.role === "student") conditions.push(eq(excuseNotesTable.studentId, authUser.id));

  let query = db
    .select({ note: excuseNotesTable, studentName: usersTable.name })
    .from(excuseNotesTable)
    .leftJoin(usersTable, eq(excuseNotesTable.studentId, usersTable.id))
    .$dynamic();

  if (conditions.length > 0) {
    const combined = conditions.reduce((a, b) => and(a, b)!);
    query = query.where(combined);
  }

  const notes = await query.orderBy(excuseNotesTable.createdAt);
  res.json(
    notes.map((r) => ({
      ...r.note,
      studentName: r.studentName ?? null,
    })),
  );
});

router.post("/excuse-notes", requireAuth, requireRole("student"), async (req, res): Promise<void> => {
  const parsed = SubmitExcuseNoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;
  const { date: rawNoteDate, ...restNote } = parsed.data;
  const noteDate = rawNoteDate instanceof Date ? rawNoteDate.toISOString().split("T")[0]! : String(rawNoteDate);
  const [note] = await db
    .insert(excuseNotesTable)
    .values({ ...restNote, date: noteDate, studentId: authUser.id })
    .returning();

  res.status(201).json({ ...note, studentName: authUser.name });
});

router.patch("/excuse-notes/:id/review", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const params = ReviewExcuseNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = ReviewExcuseNoteBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const authUser = (req as AuthRequest).user;
  const [note] = await db
    .update(excuseNotesTable)
    .set({ status: body.data.status, reviewedBy: authUser.id, reviewNote: body.data.reviewNote ?? null })
    .where(eq(excuseNotesTable.id, params.data.id))
    .returning();

  if (!note) {
    res.status(404).json({ error: "Excuse note not found" });
    return;
  }

  await auditAction({
    action: "review_excuse_note",
    performedBy: authUser.id,
    targetType: "excuse_note",
    targetId: note.id,
    details: `${body.data.status} excuse note`,
  });

  res.json({ ...note, studentName: null });
});

export default router;
