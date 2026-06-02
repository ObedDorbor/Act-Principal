import { Link } from "wouter";
import { AlertTriangle, BookOpen, ChevronRight, Users, CalendarCheck } from "lucide-react";
import { useListClasses, useGetChronicAbsenceAlerts, useGetClassPerformance } from "@workspace/api-client-react";
import { StatCard } from "@/components/ui/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/auth";

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { data: classes, isLoading: loadingClasses } = useListClasses();
  const { data: alerts, isLoading: loadingAlerts } = useGetChronicAbsenceAlerts();
  const { data: performance, isLoading: loadingPerf } = useGetClassPerformance();

  const myClasses = classes ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Welcome back, {user?.name?.split(" ")[0]}</h1>
        <p className="text-sm text-muted-foreground">Your teaching overview for today</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Your Classes" value={myClasses.length} icon={BookOpen} variant="primary" data-testid="stat-my-classes" />
        <StatCard title="Chronic Absences" value={alerts?.length ?? 0} icon={AlertTriangle} variant={(alerts?.length ?? 0) > 0 ? "danger" : "default"} data-testid="stat-alerts" />
        <StatCard title="Total Students" value={myClasses.reduce((s, c) => s + (c.studentCount ?? 0), 0)} icon={Users} data-testid="stat-students" />
      </div>

      {/* Absence alerts */}
      {(alerts?.length ?? 0) > 0 && (
        <div className="bg-amber-50 border border-amber-200 dark:bg-amber-950/20 dark:border-amber-800/50 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-200">Absence Alerts</h3>
          </div>
          <div className="space-y-2">
            {loadingAlerts ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)
            ) : (
              alerts?.slice(0, 5).map((alert) => (
                <div key={alert.studentId} className="flex items-center justify-between bg-white/60 dark:bg-black/20 rounded-lg px-3 py-2.5" data-testid={`alert-${alert.studentId}`}>
                  <div>
                    <p className="text-sm font-medium text-foreground">{alert.studentName}</p>
                    <p className="text-xs text-muted-foreground">{alert.className} — {alert.absentCount} absences</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${alert.severity === "critical" ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"}`}>
                    {alert.attendancePercentage}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Classes with attendance buttons */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Your Classes</h3>
        {loadingClasses ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 mb-2 rounded-xl" />)
        ) : myClasses.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground text-sm">No classes assigned to you yet</div>
        ) : (
          <div className="space-y-2">
            {myClasses.map((cls) => {
              const perf = performance?.find((p) => p.classId === cls.id);
              return (
                <div key={cls.id} className="bg-card border border-card-border rounded-xl px-5 py-4 flex items-center justify-between group" data-testid={`row-class-${cls.id}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                      <BookOpen className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{cls.name}</p>
                      <p className="text-xs text-muted-foreground">{cls.subject} — {cls.studentCount} students{cls.room ? ` · ${cls.room}` : ""}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {perf && (
                      <span className={`text-xs font-semibold tabular-nums hidden sm:block ${perf.attendanceRate >= 90 ? "text-emerald-500" : perf.attendanceRate >= 75 ? "text-amber-500" : "text-red-500"}`}>
                        {perf.attendanceRate}%
                      </span>
                    )}
                    <Link
                      href={`/teacher/attendance/${cls.id}`}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-xs rounded-md font-medium hover:opacity-90 transition-opacity"
                      data-testid={`button-take-attendance-${cls.id}`}
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      Take Attendance
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
