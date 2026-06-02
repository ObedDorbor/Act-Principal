import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { Save, CheckCircle, XCircle, Clock, FileCheck, Loader2, ChevronLeft } from "lucide-react";
import { useGetClass, useGetClassSeating, useBulkMarkAttendance, getGetClassSeatingQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

type Status = "present" | "absent" | "late" | "excused" | "unmarked";

const STATUS_CYCLE: Status[] = ["unmarked", "present", "absent", "late", "excused"];

const STATUS_STYLES: Record<Status, string> = {
  present: "bg-emerald-100 border-emerald-300 text-emerald-800 dark:bg-emerald-900/40 dark:border-emerald-700 dark:text-emerald-300",
  absent: "bg-red-100 border-red-300 text-red-800 dark:bg-red-900/40 dark:border-red-700 dark:text-red-300",
  late: "bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-300",
  excused: "bg-blue-100 border-blue-300 text-blue-800 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-300",
  unmarked: "bg-muted border-border text-muted-foreground",
};

const STATUS_ICON: Record<Status, typeof CheckCircle | null> = {
  present: CheckCircle,
  absent: XCircle,
  late: Clock,
  excused: FileCheck,
  unmarked: null,
};

export default function TeacherAttendance() {
  const [, params] = useRoute("/teacher/attendance/:classId");
  const classId = Number(params?.classId ?? 0);

  const { data: cls } = useGetClass(classId, { query: { queryKey: getGetClassSeatingQueryKey(classId), enabled: !!classId } });
  const { data: seating, isLoading } = useGetClassSeating(classId, { query: { queryKey: getGetClassSeatingQueryKey(classId), enabled: !!classId } });
  const bulkMark = useBulkMarkAttendance();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [statuses, setStatuses] = useState<Record<number, Status>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (seating) {
      const map: Record<number, Status> = {};
      seating.forEach((s) => { map[s.studentId] = s.status as Status; });
      setStatuses(map);
    }
  }, [seating]);

  const cycleStatus = (studentId: number) => {
    setSaved(false);
    setStatuses((prev) => {
      const current = prev[studentId] ?? "unmarked";
      const idx = STATUS_CYCLE.indexOf(current);
      const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
      return { ...prev, [studentId]: next };
    });
  };

  const markAll = (status: Status) => {
    if (!seating) return;
    setSaved(false);
    const map: Record<number, Status> = {};
    seating.forEach((s) => { map[s.studentId] = status; });
    setStatuses(map);
  };

  const handleSave = async () => {
    if (!seating) return;
    const today = new Date().toISOString().split("T")[0];
    const entries = seating
      .filter((s) => (statuses[s.studentId] ?? "unmarked") !== "unmarked")
      .map((s) => ({ studentId: s.studentId, status: statuses[s.studentId] as "present" | "absent" | "late" | "excused" }));

    if (entries.length === 0) {
      toast({ title: "No attendance marked yet", variant: "destructive" });
      return;
    }

    try {
      await bulkMark.mutateAsync({ data: { classId, date: today, entries } });
      queryClient.invalidateQueries({ queryKey: getGetClassSeatingQueryKey(classId) });
      setSaved(true);
      toast({ title: "Attendance saved successfully" });
    } catch {
      toast({ title: "Failed to save attendance", variant: "destructive" });
    }
  };

  // Arrange by rows
  const maxRow = seating ? Math.max(...seating.map((s) => s.row), 0) : 0;
  const rows = Array.from({ length: maxRow }, (_, i) =>
    seating?.filter((s) => s.row === i + 1).sort((a, b) => a.col - b.col) ?? []
  );

  const present = Object.values(statuses).filter((v) => v === "present").length;
  const absent = Object.values(statuses).filter((v) => v === "absent").length;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/teacher/dashboard" className="p-2 rounded-md hover:bg-muted transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-foreground">{cls?.name ?? "Class"} — Attendance</h1>
          <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
        </div>
      </div>

      {/* Summary bar */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          {(["present", "absent", "late", "excused"] as Status[]).map((s) => {
            const Icon = STATUS_ICON[s];
            return (
              <button key={s} onClick={() => markAll(s)} className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border capitalize transition-all hover:opacity-80", STATUS_STYLES[s])} data-testid={`button-mark-all-${s}`}>
                {Icon && <Icon className="w-3.5 h-3.5" />}
                All {s}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-emerald-500 font-medium">{present} present</span>
          <span className="text-red-500 font-medium">{absent} absent</span>
          <button
            onClick={handleSave}
            disabled={bulkMark.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            data-testid="button-save-attendance"
          >
            {bulkMark.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saved ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      {/* Status legend */}
      <div className="flex gap-2 text-xs text-muted-foreground">
        <span>Click a seat to cycle: </span>
        {STATUS_CYCLE.map((s) => (
          <span key={s} className={cn("px-1.5 py-0.5 rounded border", STATUS_STYLES[s])}>{s}</span>
        ))}
      </div>

      {/* Seating grid */}
      {isLoading ? (
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 20 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : seating?.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">No students enrolled in this class</div>
      ) : (
        <div className="space-y-3">
          {rows.map((row, ri) => (
            <div key={ri} className="flex gap-3 justify-center">
              {row.map((seat) => {
                const status = statuses[seat.studentId] ?? "unmarked";
                const Icon = STATUS_ICON[status];
                return (
                  <button
                    key={seat.studentId}
                    onClick={() => cycleStatus(seat.studentId)}
                    className={cn(
                      "relative flex flex-col items-center justify-center w-24 h-20 rounded-xl border-2 text-xs font-medium transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer select-none",
                      STATUS_STYLES[status]
                    )}
                    data-testid={`seat-${seat.studentId}`}
                  >
                    {Icon && <Icon className="w-4 h-4 mb-1" />}
                    <span className="text-center leading-tight px-1 truncate w-full text-center">{seat.studentName.split(" ")[0]}</span>
                    <span className="text-[10px] opacity-70 capitalize">{status}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
