import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { BookMarked, Loader2, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface ClassInfo { id: number; name: string; subject: string }
interface GradebookRow {
  studentId: number; studentName: string; studentSchoolId: string | null;
  participation: number | null; assignment1: number | null; assignment2: number | null;
  assignment3: number | null; test: number | null;
  ids: { participation: number | null; assignment1: number | null; assignment2: number | null; assignment3: number | null; test: number | null };
}
type Category = "participation" | "assignment1" | "assignment2" | "assignment3" | "test";

const CATS: { key: Category; label: string }[] = [
  { key: "participation", label: "Participation" },
  { key: "assignment1", label: "Assignment 1" },
  { key: "assignment2", label: "Assignment 2" },
  { key: "assignment3", label: "Assignment 3" },
  { key: "test", label: "Test" },
];

function letterGrade(avg: number | null) {
  if (avg === null) return "—";
  if (avg >= 90) return "A";
  if (avg >= 80) return "B";
  if (avg >= 70) return "C";
  if (avg >= 60) return "D";
  return "F";
}

function gradeColor(val: number | null) {
  if (val === null) return "text-muted-foreground";
  if (val >= 90) return "text-emerald-600 dark:text-emerald-400";
  if (val >= 70) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

export default function TeacherGradebook() {
  const [classId, setClassId] = useState<number | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: classes } = useQuery<ClassInfo[]>({
    queryKey: ["my-classes"],
    queryFn: () => apiFetch("/classes"),
  });

  const { data: rows, isLoading } = useQuery<GradebookRow[]>({
    queryKey: ["gradebook", classId],
    queryFn: () => apiFetch(`/grades/class/${classId}`),
    enabled: !!classId,
  });

  const saveMutation = useMutation({
    mutationFn: ({ studentId, category, value }: { studentId: number; category: Category; value: number }) =>
      apiFetch("/grades", { method: "POST", body: JSON.stringify({ studentId, classId, category, value }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["gradebook", classId] }); setEdits({}); },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const key = (sid: number, cat: Category) => `${sid}:${cat}`;

  const handleSave = () => {
    const pending = Object.entries(edits).filter(([, v]) => v !== "");
    if (pending.length === 0) { toast({ title: "No changes to save" }); return; }
    for (const [k, v] of pending) {
      const [sid, cat] = k.split(":");
      const num = Number(v);
      if (isNaN(num) || num < 0 || num > 100) { toast({ title: `Invalid grade value: ${v}`, variant: "destructive" }); return; }
      saveMutation.mutate({ studentId: Number(sid), category: cat as Category, value: num });
    }
    toast({ title: `Saved ${pending.length} grade(s)` });
  };

  const currentClass = classes?.find((c) => c.id === classId);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><BookMarked className="w-5 h-5 text-primary" /> Grade Book</h1>
          <p className="text-sm text-muted-foreground">Edit grades per student · Max 100 per category</p>
        </div>
        <div className="flex items-center gap-3">
          <select value={classId ?? ""} onChange={(e) => { setClassId(Number(e.target.value)); setEdits({}); }}
            className="px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="">Select class…</option>
            {classes?.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.subject}</option>)}
          </select>
          {Object.keys(edits).length > 0 && (
            <button onClick={handleSave} disabled={saveMutation.isPending}
              className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-md font-medium hover:opacity-90 transition-opacity">
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          )}
        </div>
      </div>

      {!classId ? (
        <div className="py-16 text-center text-muted-foreground text-sm">Select a class to view the grade book</div>
      ) : isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : !rows?.length ? (
        <div className="py-16 text-center text-muted-foreground text-sm">No students enrolled in this class</div>
      ) : (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-card-border bg-muted/30">
            <p className="text-sm font-medium text-foreground">{currentClass?.name} · {rows.length} students</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-card-border">
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Student</th>
                  {CATS.map((c) => (
                    <th key={c.key} className="text-center px-3 py-3 text-xs font-medium text-muted-foreground min-w-[110px]">{c.label}</th>
                  ))}
                  <th className="text-center px-3 py-3 text-xs font-medium text-muted-foreground min-w-[80px]">Average</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const vals = CATS.map((c) => {
                    const editVal = edits[key(row.studentId, c.key)];
                    return editVal !== undefined ? (editVal === "" ? null : Number(editVal)) : row[c.key];
                  });
                  const filled = vals.filter((v) => v !== null) as number[];
                  const avg = filled.length > 0 ? filled.reduce((a, b) => a + b, 0) / filled.length : null;

                  return (
                    <tr key={row.studentId} className={cn("border-b border-card-border last:border-0", i % 2 === 0 ? "bg-background" : "bg-muted/10")}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{row.studentName}</p>
                        {row.studentSchoolId && <p className="text-xs text-muted-foreground">{row.studentSchoolId}</p>}
                      </td>
                      {CATS.map((c) => {
                        const stored = row[c.key];
                        const editKey = key(row.studentId, c.key);
                        const editVal = edits[editKey];
                        const displayVal = editVal !== undefined ? editVal : (stored !== null ? String(stored) : "");

                        return (
                          <td key={c.key} className="px-3 py-2 text-center">
                            <input type="number" min="0" max="100" step="1"
                              value={displayVal}
                              onChange={(e) => setEdits((prev) => ({ ...prev, [editKey]: e.target.value }))}
                              placeholder="—"
                              className={cn("w-20 text-center px-2 py-1.5 text-sm rounded border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring",
                                displayVal && gradeColor(Number(displayVal)))} />
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-center">
                        <span className={cn("font-bold text-sm", gradeColor(avg))}>
                          {avg !== null ? avg.toFixed(1) : "—"}
                        </span>
                        <span className="ml-1 text-xs text-muted-foreground">({letterGrade(avg)})</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
