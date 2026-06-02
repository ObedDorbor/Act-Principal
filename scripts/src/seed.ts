import { db, usersTable, classesTable, classEnrollmentsTable, attendanceTable, assignmentsTable, excuseNotesTable } from "@workspace/db";
import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "smartattend_salt").digest("hex");
}

const PW = hashPassword("password");

async function seed() {
  console.log("Seeding database...");

  // Clear existing data
  await db.delete(excuseNotesTable);
  await db.delete(attendanceTable);
  await db.delete(assignmentsTable);
  await db.delete(classEnrollmentsTable);
  await db.delete(classesTable);
  await db.delete(usersTable);

  // Create users
  const [admin] = await db.insert(usersTable).values({
    name: "Dr. Sarah Mitchell",
    email: "admin@smartattend.edu",
    passwordHash: PW,
    role: "admin",
    department: "Administration",
  }).returning();

  const [teacher1] = await db.insert(usersTable).values({
    name: "Prof. James Carter",
    email: "teacher@smartattend.edu",
    passwordHash: PW,
    role: "teacher",
    department: "Computer Science",
  }).returning();

  const [teacher2] = await db.insert(usersTable).values({
    name: "Prof. Linda Torres",
    email: "teacher2@smartattend.edu",
    passwordHash: PW,
    role: "teacher",
    department: "Mathematics",
  }).returning();

  const students = await db.insert(usersTable).values([
    { name: "Alex Johnson", email: "student@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU001", department: "Computer Science" },
    { name: "Emily Rodriguez", email: "emily@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU002", department: "Computer Science" },
    { name: "Marcus Williams", email: "marcus@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU003", department: "Mathematics" },
    { name: "Priya Sharma", email: "priya@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU004", department: "Computer Science" },
    { name: "Kai Nakamura", email: "kai@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU005", department: "Mathematics" },
    { name: "Sofia Patel", email: "sofia@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU006", department: "Computer Science" },
    { name: "Theo Dubois", email: "theo@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU007", department: "Computer Science" },
    { name: "Amara Osei", email: "amara@smartattend.edu", passwordHash: PW, role: "student" as const, studentId: "STU008", department: "Mathematics" },
  ]).returning();

  console.log(`Created ${students.length + 3} users`);

  // Create classes
  const [cs101] = await db.insert(classesTable).values({
    name: "CS 101",
    subject: "Introduction to Computer Science",
    teacherId: teacher1.id,
    schedule: "Mon/Wed/Fri 9:00-10:00",
    room: "Tech Hall 201",
  }).returning();

  const [cs301] = await db.insert(classesTable).values({
    name: "CS 301",
    subject: "Data Structures & Algorithms",
    teacherId: teacher1.id,
    schedule: "Tue/Thu 11:00-12:30",
    room: "Tech Hall 305",
  }).returning();

  const [math201] = await db.insert(classesTable).values({
    name: "MATH 201",
    subject: "Calculus II",
    teacherId: teacher2.id,
    schedule: "Mon/Wed 14:00-15:30",
    room: "Science Block 104",
  }).returning();

  const [ai401] = await db.insert(classesTable).values({
    name: "CS 401",
    subject: "Machine Learning",
    teacherId: teacher1.id,
    schedule: "Thu/Fri 13:00-14:30",
    room: "Tech Hall 401",
  }).returning();

  console.log("Created 4 classes");

  // Enroll students
  const enrollments = [
    // CS 101: all CS students
    ...students.filter((s) => s.department === "Computer Science").map((s) => ({ classId: cs101.id, studentId: s.id })),
    // CS 301: 4 CS students
    ...students.filter((s) => s.department === "Computer Science").slice(0, 4).map((s) => ({ classId: cs301.id, studentId: s.id })),
    // MATH 201: math students + 2 CS students
    ...students.filter((s) => s.department === "Mathematics").map((s) => ({ classId: math201.id, studentId: s.id })),
    ...students.filter((s) => s.department === "Computer Science").slice(0, 2).map((s) => ({ classId: math201.id, studentId: s.id })),
    // AI 401: upper level
    ...students.filter((s) => s.department === "Computer Science").slice(0, 3).map((s) => ({ classId: ai401.id, studentId: s.id })),
  ];

  await db.insert(classEnrollmentsTable).values(enrollments);
  console.log(`Created ${enrollments.length} enrollments`);

  // Generate attendance for past 20 school days
  const today = new Date();
  const attendanceRecords: Parameters<typeof db.insert>[0] extends { values: (v: infer V) => any } ? V[] : any[] = [];

  for (let d = 20; d >= 1; d--) {
    const date = new Date(today);
    date.setDate(date.getDate() - d);
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue; // skip weekends
    const dateStr = date.toISOString().split("T")[0]!;

    for (const enrollment of enrollments) {
      // Alex (STU001) has poor attendance: 70%
      const isAlex = enrollment.studentId === students[0]!.id;
      // Emily has warning-level: 82%
      const isEmily = enrollment.studentId === students[1]!.id;

      let rand = Math.random();
      let status: "present" | "absent" | "late" | "excused";

      if (isAlex) {
        // 70% present, 20% absent, 5% late, 5% excused
        if (rand < 0.70) status = "present";
        else if (rand < 0.90) status = "absent";
        else if (rand < 0.95) status = "late";
        else status = "excused";
      } else if (isEmily) {
        // 82% present
        if (rand < 0.82) status = "present";
        else if (rand < 0.90) status = "absent";
        else if (rand < 0.95) status = "late";
        else status = "excused";
      } else {
        // Most students have good attendance: 93%+
        if (rand < 0.93) status = "present";
        else if (rand < 0.97) status = "absent";
        else if (rand < 0.99) status = "late";
        else status = "excused";
      }

      attendanceRecords.push({
        studentId: enrollment.studentId,
        classId: enrollment.classId,
        date: dateStr,
        status,
      });
    }
  }

  // Insert in batches
  const batchSize = 100;
  for (let i = 0; i < attendanceRecords.length; i += batchSize) {
    await db.insert(attendanceTable).values(attendanceRecords.slice(i, i + batchSize));
  }
  console.log(`Created ${attendanceRecords.length} attendance records`);

  // Assignments
  const assignments = await db.insert(assignmentsTable).values([
    {
      title: "Python Basics Exercise",
      description: "Complete exercises 1-5 from the lab manual covering variables, loops, and functions.",
      classId: cs101.id,
      dueDate: new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
    },
    {
      title: "Binary Search Tree Implementation",
      description: "Implement a BST with insert, delete, and search operations. Include unit tests.",
      classId: cs301.id,
      dueDate: new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
    },
    {
      title: "Calculus Integration Problem Set",
      description: "Solve problems 5.1 through 5.20 from the textbook. Show all work.",
      classId: math201.id,
      dueDate: new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
    },
    {
      title: "Neural Network from Scratch",
      description: "Build a basic feedforward neural network using NumPy. No deep learning frameworks allowed.",
      classId: ai401.id,
      dueDate: new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
    },
    {
      title: "Midterm Project: CLI App",
      description: "Build a command-line application that demonstrates OOP principles.",
      classId: cs101.id,
      dueDate: new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
    },
  ]).returning();

  console.log(`Created ${assignments.length} assignments`);

  // Excuse notes
  await db.insert(excuseNotesTable).values([
    {
      studentId: students[0]!.id,
      date: new Date(today.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
      reason: "I was ill with a respiratory infection and visited the campus clinic. Please find the attached medical certificate.",
      status: "pending" as const,
    },
    {
      studentId: students[0]!.id,
      date: new Date(today.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
      reason: "Family emergency requiring me to travel home urgently.",
      status: "approved" as const,
      reviewedBy: teacher1.id,
      reviewNote: "Approved. Please make up any missed work.",
    },
    {
      studentId: students[1]!.id,
      date: new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
      reason: "Attending a regional hackathon representing the university CS department.",
      status: "pending" as const,
    },
    {
      studentId: students[3]!.id,
      date: new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]!,
      reason: "Medical appointment that could not be rescheduled.",
      status: "rejected" as const,
      reviewedBy: teacher1.id,
      reviewNote: "Rejected: Insufficient documentation provided. Please resubmit with a medical note.",
    },
  ]);

  console.log("Created excuse notes");
  console.log("\nSeed complete!");
  console.log("\nDemo accounts:");
  console.log("  Admin:   admin@smartattend.edu / password");
  console.log("  Teacher: teacher@smartattend.edu / password");
  console.log("  Student: student@smartattend.edu / password");
}

seed().then(() => process.exit(0)).catch((err) => { console.error(err); process.exit(1); });
