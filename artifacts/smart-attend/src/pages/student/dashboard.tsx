import { useAuth } from "@/contexts/auth";
import { useGetStudentAttendanceSummary, useGetTodaySchedule } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Clock, Radio, CheckCircle, XCircle, AlertCircle, CalendarDays } from "lucide-react";

function AttendanceRing({ pct, size = 120 }: { pct: number; size?: number }) {
  const r = 46;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color = pct >= 90 ? "#10b981" : pct >= 75 ? "#f59e0b" : "#ef4444";

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="-rotate-90">
      <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
      <circle
        cx="50" cy="50" r={r} fill="none"
        stroke={color}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${circ} ${circ}`}
        strokeDashoffset={offset}
        className="transition-all duration-700"
      />
    </svg>
  );
}

const SCHEDULE_STATUS_CONFIG: Record<string, { icon: typeof CheckCircle; color: string; bg: string; label: string }> = {
  present: { icon: CheckCircle, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/30", label: "Present" },
  absent: { icon: XCircle, color: "text-red-500", bg: "bg-red-50 dark:bg-red-950/30", label: "Absent" },
  late: { icon: AlertCircle, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-950/30", label: "Late" },
  excused: { icon: CheckCircle, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950/30", label: "Excused" },
  upcoming: { icon: Clock, color: "text-muted-foreground", bg: "bg-muted/30", label: "Upcoming" },
  ongoing: { icon: Radio, color: "text-primary", bg: "bg-primary/5", label: "Ongoing" },
};

export default function StudentDashboard() {
  const { user } = useAuth();
  const { data: summary, isLoading: loadingSummary } = useGetStudentAttendanceSummary(user?.id ?? 0, {
    query: { enabled: !!user?.id },
  });
  const { data: schedule, isLoading: loadingSchedule } = useGetTodaySchedule({ studentId: user?.id });

  const pct = summary?.percentage ?? 0;
  const ringColor = pct >= 90 ? "text-emerald-500" : pct >= 75 ? "text-amber-500" : "text-red-500";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">My Dashboard</h1>
        <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
      </div>

      {/* Attendance summary with ring */}
      <div className="bg-card border border-card-border rounded-xl p-6">
        <h3 className="text-sm font-semibold text-foreground mb-5">Attendance Overview</h3>
        {loadingSummary ? (
          <div className="flex items-center gap-8">
            <Skeleton className="w-28 h-28 rounded-full" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-28" />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-8 flex-wrap">
            <div className="relative">
              <AttendanceRing pct={pct} size={120} />
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <span className={cn("text-2xl font-bold tabular-nums", ringColor)}>{pct}%</span>
                <span className="text-xs text-muted-foreground">attended</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-8 gap-y-3 flex-1">
              {[
                { label: "Total Classes", value: summary?.totalClasses ?? 0, color: "text-foreground" },
                { label: "Attended", value: summary?.attended ?? 0, color: "text-emerald-500" },
                { label: "Absent", value: summary?.absent ?? 0, color: "text-red-500" },
                { label: "Late", value: summary?.late ?? 0, color: "text-amber-500" },
                { label: "Excused", value: summary?.excused ?? 0, color: "text-blue-500" },
                {
                  label: "Status",
                  value: summary?.status === "good" ? "Good" : summary?.status === "warning" ? "At Risk" : "Critical",
                  color: summary?.status === "good" ? "text-emerald-500" : summary?.status === "warning" ? "text-amber-500" : "text-red-500"
                },
              ].map((item) => (
                <div key={item.label}>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className={cn("text-base font-bold tabular-nums", item.color)}>{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Status warning */}
        {summary && summary.status !== "good" && (
          <div className={cn(
            "mt-5 px-4 py-3 rounded-lg text-sm",
            summary.status === "critical"
              ? "bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/20 dark:text-red-300 dark:border-red-800/50"
              : "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-300 dark:border-amber-800/50"
          )}>
            {summary.status === "critical"
              ? "Your attendance is critically low. You may be ineligible for exams."
              : "Your attendance is below 90%. Please improve your attendance to stay in good standing."}
          </div>
        )}
      </div>

      {/* Today's schedule timeline */}
      <div className="bg-card border border-card-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">Today's Schedule</h3>
        </div>
        {loadingSchedule ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
          </div>
        ) : !schedule?.length ? (
          <div className="py-8 text-center text-muted-foreground text-sm">No classes scheduled for today</div>
        ) : (
          <div className="relative">
            <div className="absolute left-4 top-5 bottom-5 w-px bg-border" />
            <div className="space-y-2">
              {schedule.map((entry, i) => {
                const cfg = SCHEDULE_STATUS_CONFIG[entry.status] ?? SCHEDULE_STATUS_CONFIG.upcoming;
                const Icon = cfg.icon;
                const isOngoing = entry.status === "ongoing";
                return (
                  <div key={i} className={cn("flex items-center gap-4 pl-10 pr-4 py-3 rounded-lg relative", cfg.bg)} data-testid={`schedule-${i}`}>
                    <div className={cn("absolute left-2.5 w-3 h-3 rounded-full border-2 bg-background", isOngoing ? "border-primary" : "border-border")}>
                      {isOngoing && <span className="absolute inset-0 rounded-full bg-primary/30 animate-ping" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-foreground truncate">{entry.className}</p>
                        {isOngoing && <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary text-white font-medium shrink-0">Live</span>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {entry.time} {entry.room ? `· ${entry.room}` : ""} {entry.teacherName ? `· ${entry.teacherName}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs shrink-0">
                      <Icon className={cn("w-3.5 h-3.5", cfg.color)} />
                      <span className={cfg.color}>{cfg.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
