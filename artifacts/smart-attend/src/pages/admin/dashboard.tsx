import { Users, BookOpen, CalendarCheck, AlertTriangle, Zap, ClipboardList } from "lucide-react";
import { useGetSchoolSummary, useGetAttendanceTrends, useGetClassPerformance } from "@workspace/api-client-react";
import { StatCard } from "@/components/ui/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

export default function AdminDashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetSchoolSummary();
  const { data: trends, isLoading: loadingTrends } = useGetAttendanceTrends();
  const { data: performance, isLoading: loadingPerf } = useGetClassPerformance();

  const last14 = trends?.slice(-14) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">School Overview</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Real-time metrics across the institution</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {loadingSummary ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
        ) : (
          <>
            <StatCard title="Students" value={summary?.totalStudents ?? 0} icon={Users} variant="primary" data-testid="stat-total-students" />
            <StatCard title="Teachers" value={summary?.totalTeachers ?? 0} icon={Users} data-testid="stat-total-teachers" />
            <StatCard title="Classes" value={summary?.totalClasses ?? 0} icon={BookOpen} data-testid="stat-total-classes" />
            <StatCard
              title="Today's Attendance"
              value={`${summary?.todayAttendanceRate ?? 0}%`}
              icon={CalendarCheck}
              variant={(summary?.todayAttendanceRate ?? 0) >= 85 ? "success" : "warning"}
              data-testid="stat-attendance-rate"
            />
            <StatCard
              title="Chronic Absences"
              value={summary?.chronicAbsences ?? 0}
              icon={AlertTriangle}
              variant={(summary?.chronicAbsences ?? 0) > 0 ? "danger" : "default"}
              data-testid="stat-chronic-absences"
            />
            <StatCard
              title="Pending Notes"
              value={summary?.pendingExcuseNotes ?? 0}
              icon={ClipboardList}
              variant={(summary?.pendingExcuseNotes ?? 0) > 0 ? "warning" : "default"}
              data-testid="stat-pending-notes"
            />
          </>
        )}
      </div>

      {/* Attendance trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-card-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Attendance Trend (14 days)</h3>
          {loadingTrends ? (
            <Skeleton className="h-48" />
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={last14}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 12 }}
                  formatter={(v: number) => [`${v}%`, "Attendance"]}
                />
                <Line type="monotone" dataKey="rate" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Class performance */}
        <div className="bg-card border border-card-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Class Attendance Rates</h3>
          {loadingPerf ? (
            <Skeleton className="h-48" />
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={performance?.slice(0, 6) ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="className" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 12 }}
                  formatter={(v: number) => [`${v}%`]}
                />
                <Bar dataKey="attendanceRate" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Class performance table */}
      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold text-foreground">Class Performance Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Class</th>
                <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Subject</th>
                <th className="text-left px-5 py-2.5 text-xs font-medium text-muted-foreground">Teacher</th>
                <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Students</th>
                <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Attendance</th>
                <th className="text-right px-5 py-2.5 text-xs font-medium text-muted-foreground">Submissions</th>
              </tr>
            </thead>
            <tbody>
              {loadingPerf ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="px-5 py-3" colSpan={6}><Skeleton className="h-4 w-full" /></td>
                  </tr>
                ))
              ) : performance?.length === 0 ? (
                <tr><td className="px-5 py-8 text-center text-muted-foreground text-sm" colSpan={6}>No class data yet</td></tr>
              ) : (
                performance?.map((cls) => (
                  <tr key={cls.classId} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors" data-testid={`row-class-${cls.classId}`}>
                    <td className="px-5 py-3 font-medium text-foreground">{cls.className}</td>
                    <td className="px-5 py-3 text-muted-foreground">{cls.subject}</td>
                    <td className="px-5 py-3 text-muted-foreground">{cls.teacherName ?? "—"}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{cls.studentCount}</td>
                    <td className="px-5 py-3 text-right">
                      <span className={`font-semibold tabular-nums ${cls.attendanceRate >= 90 ? "text-emerald-500" : cls.attendanceRate >= 75 ? "text-amber-500" : "text-red-500"}`}>
                        {cls.attendanceRate}%
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">{cls.submissionRate}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
