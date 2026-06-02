import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { BookMarked, Loader2, TrendingUp } from "lucide-react";
import { useAuth } from "@/contexts/auth";
import { cn } from "@/lib/utils";

interface Grade { id: number; studentId: number; classId: number; category: string; value: number; semester: string; notes?: string; className?: string }

const CATEGORY_LABELS: Record<string, string> = {
  participation: "Participation",
  assignment1: "Assignment 1",
  assignment2: "Assignment 2",
  assignment3: "Assignment 3",
  test: "Test",
};

function letterGrade(v: number) {
  if (v >= 90) return "A"; if (v >= 80) return "B"; if (v >= 70) return "C"; if (v >= 60) return "D"; return "F";
}

function gradeColor(v: number) {
  if (v >= 90) return "text-emerald-600 dark:text-emerald-400";
  if (v >= 70) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

function progressBg(v: number) {
  if (v >= 90) return "bg-emerald-500";
  if (v >= 70) return "bg-amber-500";
  return "bg-red-500";
}

export default function StudentGrades() {
  const { user } = useAuth();

  const { data: grades = [], isLoading } = useQuery<Grade[]>({
    queryKey: ["my-grades"],
    queryFn: () => apiFetch(`/grades?studentId=${user?.id}`),
    enabled: !!user,
  });

  // Group by class
  const byClass = grades.reduce<Record<string, Grade[]>>((acc, g) => {
    const k = g.className ?? `Class ${g.classId}`;
    if (!acc[k]) acc[k] = [];
    acc[k].push(g);
    return acc;
  }, {});

  const overall = grades.length > 0 ? grades.reduce((s, g) => s + g.value, 0) / grades.length : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><BookMarked className="w-5 h-5 text-primary" /> My Grades</h1>
        <p className="text-sm text-muted-foreground">Your grade book across all classes</p>
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : grades.length === 0 ? (
        <div className="py-16 text-center">
          <BookMarked className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No grades have been entered yet</p>
        </div>
      ) : (
        <>
          {/* Overall average */}
          {overall !== null && (
            <div className="bg-card border border-card-border rounded-xl p-5 flex items-center gap-5">
              <div className="flex-1">
                <p className="text-xs font-medium text-muted-foreground mb-1">Overall Average</p>
                <div className="flex items-baseline gap-2">
                  <span className={cn("text-3xl font-bold", gradeColor(overall))}>{overall.toFixed(1)}</span>
                  <span className={cn("text-lg font-semibold", gradeColor(overall))}>{letterGrade(overall)}</span>
                </div>
                <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full transition-all", progressBg(overall))} style={{ width: `${overall}%` }} />
                </div>
              </div>
              <TrendingUp className={cn("w-10 h-10 shrink-0", gradeColor(overall))} />
            </div>
          )}

          {/* Per class */}
          {Object.entries(byClass).map(([className, classGrades]) => {
            const classAvg = classGrades.reduce((s, g) => s + g.value, 0) / classGrades.length;
            return (
              <div key={className} className="bg-card border border-card-border rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-card-border bg-muted/30 flex items-center justify-between">
                  <p className="font-semibold text-foreground text-sm">{className}</p>
                  <div className="flex items-center gap-2">
                    <span className={cn("text-sm font-bold", gradeColor(classAvg))}>{classAvg.toFixed(1)}</span>
                    <span className={cn("text-xs px-1.5 py-0.5 rounded font-bold", classAvg >= 90 ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600" : classAvg >= 70 ? "bg-amber-100 dark:bg-amber-900/40 text-amber-600" : "bg-red-100 dark:bg-red-900/40 text-red-600")}>
                      {letterGrade(classAvg)}
                    </span>
                  </div>
                </div>
                <div className="divide-y divide-card-border">
                  {classGrades.map((g) => (
                    <div key={g.id} className="px-5 py-3 flex items-center gap-4">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-foreground">{CATEGORY_LABELS[g.category] ?? g.category}</p>
                        {g.notes && <p className="text-xs text-muted-foreground mt-0.5">{g.notes}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="w-24 h-1.5 bg-muted rounded-full mb-1">
                          <div className={cn("h-full rounded-full", progressBg(g.value))} style={{ width: `${g.value}%` }} />
                        </div>
                        <span className={cn("text-sm font-bold", gradeColor(g.value))}>{g.value.toFixed(0)} <span className="text-xs">({letterGrade(g.value)})</span></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
