import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { LineChart, AlertTriangle, CheckCircle, TrendingDown, Loader2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface ClassInfo { id: number; name: string; subject: string }
interface GradebookRow {
  studentId: number; studentName: string; studentSchoolId: string | null;
  participation: number | null; assignment1: number | null; assignment2: number | null;
  assignment3: number | null; test: number | null;
}
interface AttendanceSummary { studentId: number; percentage: number; status: string }

function avg(vals: (number | null)[]): number | null {
  const f = vals.filter((v): v is number => v !== null);
  return f.length ? f.reduce((a, b) => a + b, 0) / f.length : null;
}

function letterGrade(v: number | null) {
  if (v === null) return "N/A";
  if (v >= 90) return "A"; if (v >= 80) return "B"; if (v >= 70) return "C"; if (v >= 60) return "D"; return "F";
}

export default function TeacherAnalytics() {
  const [classId, setClassId] = useState<number | null>(null);

  const { data: classes } = useQuery<ClassInfo[]>({
    queryKey: ["my-classes"],
    queryFn: () => apiFetch("/classes"),
  });

  const { data: rows, isLoading: loadingGrades } = useQuery<GradebookRow[]>({
    queryKey: ["gradebook", classId],
    queryFn: () => apiFetch(`/grades/class/${classId}`),
    enabled: !!classId,
  });

  const { data: attendanceSummaries, isLoading: loadingAtt } = useQuery<AttendanceSummary[]>({
    queryKey: ["att-summaries", classId],
    queryFn: async () => {
      if (!rows) return [];
      return Promise.all(rows.map((r) => apiFetch<AttendanceSummary>(`/attendance/student/${r.studentId}/summary?classId=${classId}`)));
    },
    enabled: !!rows && rows.length > 0,
  });

  const isLoading = loadingGrades || loadingAtt;
  const attMap = new Map(attendanceSummaries?.map((a) => [a.studentId, a]) ?? []);

  const students = rows?.map((row) => {
    const gradeAvg = avg([row.participation, row.assignment1, row.assignment2, row.assignment3, row.test]);
    const attInfo = attMap.get(row.studentId);
    const attPct = attInfo?.percentage ?? null;
    const graded = [row.participation, row.assignment1, row.assignment2, row.assignment3, row.test].filter((v) => v !== null).length;
    const atRisk = (gradeAvg !== null && gradeAvg < 65) || (attPct !== null && attPct < 80);
    return { ...row, gradeAvg, attPct, graded, atRisk };
  }) ?? [];

  const atRiskCount = students.filter((s) => s.atRisk).length;
  const classAvgGrade = avg(students.map((s) => s.gradeAvg));
  const classAvgAtt = avg(students.map((s) => s.attPct));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><LineChart className="w-5 h-5 text-primary" /> Student Analytics</h1>
          <p className="text-sm text-muted-foreground">Attendance, grades, and at-risk alerts per student</p>
        </div>
        <select value={classId ?? ""} onChange={(e) => setClassId(Number(e.target.value))}
          className="px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Select class…</option>
          {classes?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {!classId ? (
        <div className="py-16 text-center text-muted-foreground text-sm">Select a class to see analytics</div>
      ) : isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: "Students", value: students.length, icon: Users, color: "text-primary" },
              { label: "At Risk", value: atRiskCount, icon: AlertTriangle, color: "text-red-500" },
              { label: "Class Avg Grade", value: classAvgGrade !== null ? `${classAvgGrade.toFixed(1)}%` : "—", icon: LineChart, color: "text-amber-500" },
              { label: "Class Avg Attend.", value: classAvgAtt !== null ? `${classAvgAtt.toFixed(1)}%` : "—", icon: CheckCircle, color: "text-emerald-500" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="bg-card border border-card-border rounded-xl p-4">
                <Icon className={cn("w-5 h-5 mb-2", color)} />
                <p className="text-2xl font-bold text-foreground">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>

          {/* Student table */}
          <div className="bg-card border border-card-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-card-border bg-muted/30">
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Student</th>
                    <th className="text-center px-3 py-3 text-xs font-medium text-muted-foreground">Attendance</th>
                    <th className="text-center px-3 py-3 text-xs font-medium text-muted-foreground">Avg Grade</th>
                    <th className="text-center px-3 py-3 text-xs font-medium text-muted-foreground">Grades Entered</th>
                    <th className="text-center px-3 py-3 text-xs font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, i) => (
                    <tr key={s.studentId} className={cn("border-b border-card-border last:border-0", i % 2 === 0 ? "bg-background" : "bg-muted/10")}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{s.studentName}</p>
                        {s.studentSchoolId && <p className="text-xs text-muted-foreground">{s.studentSchoolId}</p>}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className={cn("font-medium", s.attPct !== null && s.attPct < 80 ? "text-red-500" : "text-emerald-600 dark:text-emerald-400")}>
                          {s.attPct !== null ? `${s.attPct.toFixed(1)}%` : "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className={cn("font-medium", s.gradeAvg !== null && s.gradeAvg < 65 ? "text-red-500" : "text-foreground")}>
                          {s.gradeAvg !== null ? `${s.gradeAvg.toFixed(1)} (${letterGrade(s.gradeAvg)})` : "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center text-foreground">{s.graded}/5</td>
                      <td className="px-3 py-3 text-center">
                        {s.atRisk ? (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 font-medium">
                            <AlertTriangle className="w-3 h-3" /> At Risk
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 font-medium">
                            <CheckCircle className="w-3 h-3" /> On Track
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
