import { db, usersTable, classesTable, classEnrollmentsTable, attendanceTable, assignmentsTable, submissionsTable, excuseNotesTable, gradesTable, messagesTable, announcementsTable } from "@workspace/db";
import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "smartattend_salt").digest("hex");
}

const PW = hashPassword("password");

async function seed() {
  console.log("🌱 Seeding SmartAttend database...\n");

  // Clear all tables
  await db.delete(announcementsTable);
  await db.delete(messagesTable);
  await db.delete(gradesTable);
  await db.delete(excuseNotesTable);
  await db.delete(submissionsTable);
  await db.delete(attendanceTable);
  await db.delete(assignmentsTable);
  await db.delete(classEnrollmentsTable);
  await db.delete(classesTable);
  await db.delete(usersTable);

  // ─── Admin ────────────────────────────────────────────────────────────────
  const [admin] = await db.insert(usersTable).values({
    name: "Dr. Sarah Mitchell",
    email: "admin@smartattend.edu",
    passwordHash: PW,
    role: "admin",
    department: "Administration",
  }).returning();

  // ─── 4 Teachers ───────────────────────────────────────────────────────────
  const [t1] = await db.insert(usersTable).values({
    name: "Ms. Jennifer Johnson",
    email: "teacher1@school.edu",
    passwordHash: PW,
    role: "teacher",
    department: "Mathematics",
  }).returning();

  const [t2] = await db.insert(usersTable).values({
    name: "Mr. Robert Williams",
    email: "teacher2@school.edu",
    passwordHash: PW,
    role: "teacher",
    department: "English",
  }).returning();

  const [t3] = await db.insert(usersTable).values({
    name: "Dr. Emily Chen",
    email: "teacher3@school.edu",
    passwordHash: PW,
    role: "teacher",
    department: "Science",
  }).returning();

  const [t4] = await db.insert(usersTable).values({
    name: "Prof. Marcus Davis",
    email: "teacher4@school.edu",
    passwordHash: PW,
    role: "teacher",
    department: "History",
  }).returning();

  // ─── 12 Students (3 per teacher) ─────────────────────────────────────────
  const studentData = [
    // Teacher 1 (Math) — STU001–STU003
    { name: "Emma Brown",      studentId: "STU001", role: "student" as const },
    { name: "Liam Taylor",     studentId: "STU002", role: "student" as const },
    { name: "Olivia Martinez", studentId: "STU003", role: "student" as const },
    // Teacher 2 (English) — STU004–STU006
    { name: "Noah Anderson",   studentId: "STU004", role: "student" as const },
    { name: "Sophia Garcia",   studentId: "STU005", role: "student" as const },
    { name: "Mason Lee",       studentId: "STU006", role: "student" as const },
    // Teacher 3 (Science) — STU007–STU009
    { name: "Ava Robinson",    studentId: "STU007", role: "student" as const },
    { name: "Ethan Wright",    studentId: "STU008", role: "student" as const },
    { name: "Isabella Hall",   studentId: "STU009", role: "student" as const },
    // Teacher 4 (History) — STU010–STU012
    { name: "James Lewis",     studentId: "STU010", role: "student" as const },
    { name: "Mia Walker",      studentId: "STU011", role: "student" as const },
    { name: "Benjamin Young",  studentId: "STU012", role: "student" as const },
  ];

  const students = await db.insert(usersTable).values(
    studentData.map((s) => ({ ...s, passwordHash: PW }))
  ).returning();

  console.log(`✅ Created ${students.length + 5} users (1 admin, 4 teachers, 12 students)`);

  // ─── 4 Classes (one per teacher) ─────────────────────────────────────────
  const [math101] = await db.insert(classesTable).values({
    name: "Math 101", subject: "Algebra & Functions",
    teacherId: t1.id, schedule: "Mon/Wed/Fri 9:00–10:00", room: "Room 201",
  }).returning();

  const [eng201] = await db.insert(classesTable).values({
    name: "English 201", subject: "Literature & Composition",
    teacherId: t2.id, schedule: "Tue/Thu 10:00–11:30", room: "Room 112",
  }).returning();

  const [sci301] = await db.insert(classesTable).values({
    name: "Science 301", subject: "Biology & Chemistry",
    teacherId: t3.id, schedule: "Mon/Wed 14:00–15:30", room: "Lab 304",
  }).returning();

  const [hist401] = await db.insert(classesTable).values({
    name: "History 401", subject: "World History",
    teacherId: t4.id, schedule: "Tue/Thu 13:00–14:30", room: "Room 205",
  }).returning();

  // ─── Enroll students (3 per class) ───────────────────────────────────────
  const enrollments = [
    // Math 101: STU001, STU002, STU003
    { classId: math101.id, studentId: students[0]!.id },
    { classId: math101.id, studentId: students[1]!.id },
    { classId: math101.id, studentId: students[2]!.id },
    // English 201: STU004, STU005, STU006
    { classId: eng201.id, studentId: students[3]!.id },
    { classId: eng201.id, studentId: students[4]!.id },
    { classId: eng201.id, studentId: students[5]!.id },
    // Science 301: STU007, STU008, STU009
    { classId: sci301.id, studentId: students[6]!.id },
    { classId: sci301.id, studentId: students[7]!.id },
    { classId: sci301.id, studentId: students[8]!.id },
    // History 401: STU010, STU011, STU012
    { classId: hist401.id, studentId: students[9]!.id },
    { classId: hist401.id, studentId: students[10]!.id },
    { classId: hist401.id, studentId: students[11]!.id },
  ];

  await db.insert(classEnrollmentsTable).values(enrollments);
  console.log(`✅ Created ${enrollments.length} enrollments (3 per class)`);

  // ─── Attendance (past 20 school days) ────────────────────────────────────
  const today = new Date();
  const attendanceRecords: { studentId: number; classId: number; date: string; status: "present" | "absent" | "late" | "excused" }[] = [];

  for (let d = 20; d >= 1; d--) {
    const date = new Date(today);
    date.setDate(date.getDate() - d);
    if (date.getDay() === 0 || date.getDay() === 6) continue;
    const dateStr = date.toISOString().split("T")[0]!;

    for (const en of enrollments) {
      // STU001 (Emma) has poor attendance
      const isAt80 = en.studentId === students[0]!.id;
      const rand = Math.random();
      let status: "present" | "absent" | "late" | "excused";

      if (isAt80) {
        status = rand < 0.75 ? "present" : rand < 0.92 ? "absent" : rand < 0.96 ? "late" : "excused";
      } else {
        status = rand < 0.93 ? "present" : rand < 0.97 ? "absent" : rand < 0.99 ? "late" : "excused";
      }

      attendanceRecords.push({ studentId: en.studentId, classId: en.classId, date: dateStr, status });
    }
  }

  const batch = 100;
  for (let i = 0; i < attendanceRecords.length; i += batch) {
    await db.insert(attendanceTable).values(attendanceRecords.slice(i, i + batch));
  }
  console.log(`✅ Created ${attendanceRecords.length} attendance records`);

  // ─── Assignments (one per class) ─────────────────────────────────────────
  const [a1] = await db.insert(assignmentsTable).values({
    title: "Algebra Problem Set 3",
    description: "Complete problems 1–20 from Chapter 4. Show all work.",
    classId: math101.id,
    dueDate: new Date(today.getTime() + 4 * 86400000).toISOString().split("T")[0]!,
  }).returning();

  const [a2] = await db.insert(assignmentsTable).values({
    title: "Essay: The Great Gatsby",
    description: "Write a 5-page analytical essay on themes of the American Dream.",
    classId: eng201.id,
    dueDate: new Date(today.getTime() + 7 * 86400000).toISOString().split("T")[0]!,
  }).returning();

  const [a3] = await db.insert(assignmentsTable).values({
    title: "Lab Report: Cell Division",
    description: "Write up your lab observations and conclusions from this week's mitosis lab.",
    classId: sci301.id,
    dueDate: new Date(today.getTime() + 3 * 86400000).toISOString().split("T")[0]!,
  }).returning();

  const [a4] = await db.insert(assignmentsTable).values({
    title: "Research Paper: WWII Causes",
    description: "2000-word research paper on the political causes of World War II.",
    classId: hist401.id,
    dueDate: new Date(today.getTime() + 10 * 86400000).toISOString().split("T")[0]!,
  }).returning();

  // One past-due assignment
  await db.insert(assignmentsTable).values({
    title: "Midterm Review Questions",
    description: "Answer review questions 1–15 from the study guide.",
    classId: math101.id,
    dueDate: new Date(today.getTime() - 2 * 86400000).toISOString().split("T")[0]!,
  });

  console.log("✅ Created 5 assignments");

  // ─── Sample submissions ───────────────────────────────────────────────────
  await db.insert(submissionsTable).values([
    {
      assignmentId: a1.id,
      studentId: students[0]!.id,
      content: "I have completed all 20 problems using the substitution method.",
      grade: "A-",
      gradeNotes: "Excellent work! Watch rounding on problem 14.",
      gradedBy: t1.id,
    },
    {
      assignmentId: a2.id,
      studentId: students[3]!.id,
      content: "Themes of the American Dream in Gatsby represent...",
      grade: "B+",
      gradeNotes: "Strong analysis, needs more textual evidence.",
      gradedBy: t2.id,
    },
  ]);

  // ─── Grades ───────────────────────────────────────────────────────────────
  const gradeEntries: { studentId: number; classId: number; category: "participation" | "assignment1" | "assignment2" | "assignment3" | "test"; value: string; gradedBy: number; semester: string }[] = [];

  const math3 = [students[0]!, students[1]!, students[2]!];
  const eng3 = [students[3]!, students[4]!, students[5]!];
  const sci3 = [students[6]!, students[7]!, students[8]!];
  const hist3 = [students[9]!, students[10]!, students[11]!];

  const classGroups = [
    { classId: math101.id, teacher: t1, studs: math3, scores: [[88, 92, 78, 85, 90], [75, 80, 72, 68, 77], [95, 97, 93, 91, 96]] },
    { classId: eng201.id, teacher: t2, studs: eng3, scores: [[82, 79, 85, 88, 80], [91, 95, 90, 93, 94], [70, 65, 72, 68, 71]] },
    { classId: sci301.id, teacher: t3, studs: sci3, scores: [[85, 88, 90, 92, 87], [60, 58, 62, 55, 59], [78, 82, 79, 81, 80]] },
    { classId: hist401.id, teacher: t4, studs: hist3, scores: [[90, 88, 92, 95, 91], [76, 72, 74, 78, 75], [83, 80, 85, 82, 84]] },
  ];

  const cats = ["participation", "assignment1", "assignment2", "assignment3", "test"] as const;

  for (const { classId, teacher, studs, scores } of classGroups) {
    for (let si = 0; si < studs.length; si++) {
      for (let ci = 0; ci < cats.length; ci++) {
        gradeEntries.push({
          studentId: studs[si]!.id,
          classId,
          category: cats[ci]!,
          value: (scores[si]![ci]!).toFixed(2),
          gradedBy: teacher.id,
          semester: "Fall 2025",
        });
      }
    }
  }

  for (let i = 0; i < gradeEntries.length; i += 50) {
    await db.insert(gradesTable).values(gradeEntries.slice(i, i + 50));
  }
  console.log(`✅ Created ${gradeEntries.length} grade entries`);

  // ─── Excuse notes ─────────────────────────────────────────────────────────
  await db.insert(excuseNotesTable).values([
    {
      studentId: students[0]!.id,
      date: new Date(today.getTime() - 5 * 86400000).toISOString().split("T")[0]!,
      reason: "Visited campus clinic with a respiratory infection. Medical certificate available.",
      status: "pending" as const,
    },
    {
      studentId: students[0]!.id,
      date: new Date(today.getTime() - 10 * 86400000).toISOString().split("T")[0]!,
      reason: "Family emergency — had to travel home urgently.",
      status: "approved" as const,
      reviewedBy: t1.id,
      reviewNote: "Approved. Please submit missed work by next Friday.",
    },
    {
      studentId: students[3]!.id,
      date: new Date(today.getTime() - 3 * 86400000).toISOString().split("T")[0]!,
      reason: "Attending a district writing competition.",
      status: "pending" as const,
    },
    {
      studentId: students[6]!.id,
      date: new Date(today.getTime() - 7 * 86400000).toISOString().split("T")[0]!,
      reason: "Medical appointment that could not be rescheduled.",
      status: "rejected" as const,
      reviewedBy: t3.id,
      reviewNote: "Please resubmit with a doctor's note.",
    },
  ]);

  // ─── Sample messages ──────────────────────────────────────────────────────
  await db.insert(messagesTable).values([
    {
      fromUserId: students[0]!.id,
      toUserId: t1.id,
      subject: "Question about Problem Set 3",
      body: "Hi Ms. Johnson, I'm confused about problem 14. Could we meet during office hours?",
      read: false,
    },
    {
      fromUserId: t1.id,
      toUserId: students[0]!.id,
      subject: "Re: Question about Problem Set 3",
      body: "Hi Emma! Yes, come by Thursday at 2pm. Bring your work so far.",
      read: false,
    },
    {
      fromUserId: students[3]!.id,
      toUserId: t2.id,
      subject: "Essay topic clarification",
      body: "Mr. Williams, can my essay focus on the green light symbolism specifically?",
      read: true,
    },
  ]);

  // ─── Sample announcements ─────────────────────────────────────────────────
  await db.insert(announcementsTable).values([
    {
      authorId: t1.id,
      title: "Quiz on Friday — Chapter 4",
      body: "Reminder: there will be a 20-minute quiz covering Chapter 4 (Linear Equations) this Friday. Bring a calculator.",
      targetRole: "student",
      type: "quiz",
    },
    {
      authorId: t2.id,
      title: "Essay Draft Due Next Tuesday",
      body: "Please bring a printed draft of your Gatsby essay to class next Tuesday. Peer review workshop.",
      targetRole: "student",
      type: "assignment",
    },
    {
      authorId: admin.id,
      title: "School Closed — Staff Development Day",
      body: "Reminder: school will be closed next Monday for a staff professional development day. No classes.",
      targetRole: "all",
      type: "general",
    },
    {
      authorId: t3.id,
      title: "Lab Safety Reminder",
      body: "All students must wear goggles and gloves during Friday's chemistry lab. No exceptions.",
      targetRole: "student",
      type: "general",
    },
  ]);

  console.log("✅ Created excuse notes, messages, and announcements");

  console.log("\n" + "─".repeat(50));
  console.log("🎉 Seed complete!\n");
  console.log("Demo accounts (password: 'password' for all)\n");
  console.log("  Admin:      admin@smartattend.edu");
  console.log("  Teacher 1:  teacher1@school.edu     (Math 101)");
  console.log("  Teacher 2:  teacher2@school.edu     (English 201)");
  console.log("  Teacher 3:  teacher3@school.edu     (Science 301)");
  console.log("  Teacher 4:  teacher4@school.edu     (History 401)");
  console.log("  Students:   STU001–STU012  (e.g. STU001 = Emma Brown)");
  console.log("─".repeat(50));
}

seed().then(() => process.exit(0)).catch((err) => { console.error(err); process.exit(1); });
