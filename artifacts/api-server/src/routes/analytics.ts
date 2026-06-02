import { Router, type IRouter } from "express";
import { db, usersTable, classesTable, attendanceTable, excuseNotesTable, assignmentsTable, classEnrollmentsTable } from "@workspace/db";
import { eq, and, gte, sql, desc } from "drizzle-orm";
import { requireAuth, requireRole } from "../lib/auth";

const router: IRouter = Router();

// GET /analytics/school-summary
router.get("/analytics/school-summary", requireAuth, requireRole("admin", "teacher"), async (_req, res): Promise<void> => {
  const today = new Date().toISOString().split("T")[0];

  const [studentCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable)
    .where(eq(usersTable.role, "student"));

  const [teacherCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable)
    .where(eq(usersTable.role, "teacher"));

  const [classCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(classesTable);

  // Today's attendance rate
  const todayRecords = await db
    .select()
    .from(attendanceTable)
    .where(eq(attendanceTable.date, today));

  const todayPresent = todayRecords.filter((r) => r.status === "present" || r.status === "late").length;
  const todayAttendanceRate = todayRecords.length > 0
    ? Math.round((todayPresent / todayRecords.length) * 100)
    : 0;

  // Pending excuse notes
  const [pendingNotes] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(excuseNotesTable)
    .where(eq(excuseNotesTable.status, "pending"));

  // Assignments due in next 7 days
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const [dueSoon] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(assignmentsTable)
    .where(
      and(
        gte(assignmentsTable.dueDate, today),
        sql`${assignmentsTable.dueDate} <= ${nextWeek}`,
      ),
    );

  // Chronic absences (students below 90%)
  const allStudents = await db.select().from(usersTable).where(eq(usersTable.role, "student"));
  let chronicAbsences = 0;
  for (const student of allStudents) {
    const records = await db
      .select()
      .from(attendanceTable)
      .where(eq(attendanceTable.studentId, student.id));
    if (records.length === 0) continue;
    const attended = records.filter((r) => r.status === "present" || r.status === "late").length;
    const pct = (attended / records.length) * 100;
    if (pct < 90) chronicAbsences++;
  }

  res.json({
    totalStudents: studentCount?.count ?? 0,
    totalTeachers: teacherCount?.count ?? 0,
    totalClasses: classCount?.count ?? 0,
    todayAttendanceRate,
    pendingExcuseNotes: pendingNotes?.count ?? 0,
    chronicAbsences,
    assignmentsDueSoon: dueSoon?.count ?? 0,
  });
});

// GET /analytics/attendance-trends
router.get("/analytics/attendance-trends", requireAuth, async (_req, res): Promise<void> => {
  const now = new Date();
  const trendPoints = [];

  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];

    const records = await db.select().from(attendanceTable).where(eq(attendanceTable.date, dateStr));
    const present = records.filter((r) => r.status === "present" || r.status === "late").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const rate = records.length > 0 ? Math.round((present / records.length) * 100) : 0;

    trendPoints.push({ date: dateStr, presentCount: present, absentCount: absent, rate });
  }

  res.json(trendPoints);
});

// GET /analytics/class-performance
router.get("/analytics/class-performance", requireAuth, requireRole("admin", "teacher"), async (_req, res): Promise<void> => {
  const classes = await db
    .select({ cls: classesTable, teacherName: usersTable.name })
    .from(classesTable)
    .leftJoin(usersTable, eq(classesTable.teacherId, usersTable.id));

  const results = [];
  for (const { cls, teacherName } of classes) {
    const records = await db.select().from(attendanceTable).where(eq(attendanceTable.classId, cls.id));
    const attended = records.filter((r) => r.status === "present" || r.status === "late").length;
    const attRate = records.length > 0 ? Math.round((attended / records.length) * 100) : 0;

    const [studentCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(classEnrollmentsTable)
      .where(eq(classEnrollmentsTable.classId, cls.id));

    const assignments = await db.select().from(assignmentsTable).where(eq(assignmentsTable.classId, cls.id));
    const totalExpected = assignments.length * (studentCount?.count ?? 0);
    const [submissionCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(sql`submissions s`)
      .where(sql`s.assignment_id = ANY(SELECT id FROM assignments WHERE class_id = ${cls.id})`);

    const submissionRate = totalExpected > 0 ? Math.round(((submissionCount?.count ?? 0) / totalExpected) * 100) : 0;

    results.push({
      classId: cls.id,
      className: cls.name,
      subject: cls.subject,
      attendanceRate: attRate,
      submissionRate,
      studentCount: studentCount?.count ?? 0,
      teacherName: teacherName ?? null,
    });
  }

  res.json(results);
});

export default router;
