import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { useListAttendance } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  present: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  absent: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  late: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  excused: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
};

export default function StudentAttendance() {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState("");

  const { data: records, isLoading } = useListAttendance({
    studentId: user?.id,
    status: statusFilter || undefined,
  });

  const grouped: Record<string, typeof records> = {};
  records?.forEach((r) => {
    const month = r.date.slice(0, 7);
    if (!grouped[month]) grouped[month] = [];
    grouped[month]!.push(r);
  });

  const months = Object.keys(grouped).sort().reverse();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-foreground">My Attendance</h1>
          <p className="text-sm text-muted-foreground">{records?.length ?? 0} records</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          data-testid="select-status-filter"
        >
          <option value="">All statuses</option>
          <option value="present">Present</option>
          <option value="absent">Absent</option>
          <option value="late">Late</option>
          <option value="excused">Excused</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
      ) : records?.length === 0 ? (
        <div className="py-16 text-center">
          <CalendarCheck className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No attendance records{statusFilter ? ` with status "${statusFilter}"` : " yet"}</p>
        </div>
      ) : (
        months.map((month) => (
          <div key={month}>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              {new Date(month + "-01").toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h3>
            <div className="bg-card border border-card-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/20">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Date</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Class</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {grouped[month]?.sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
                    <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/10 transition-colors" data-testid={`row-attendance-${r.id}`}>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{r.date}</td>
                      <td className="px-4 py-2.5 font-medium text-foreground">{r.className ?? `Class #${r.classId}`}</td>
                      <td className="px-4 py-2.5">
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize", STATUS_STYLES[r.status])}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.notes ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
