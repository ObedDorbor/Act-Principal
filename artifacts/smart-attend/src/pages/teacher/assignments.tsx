import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { Plus, FileText, Trash2, Loader2, ChevronDown, ChevronRight, CheckCircle, Paperclip } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Assignment { id: number; title: string; description?: string; classId: number; className?: string; dueDate: string; submissionCount: number }
interface ClassInfo { id: number; name: string; subject: string }
interface Submission { id: number; studentId: number; studentName?: string; content: string; fileUrl?: string; fileName?: string; grade?: string; gradeNotes?: string; submittedAt: string }

export default function TeacherAssignments() {
  const [showCreate, setShowCreate] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [gradeModal, setGradeModal] = useState<{ submissionId: number; studentName?: string } | null>(null);
  const [gradeForm, setGradeForm] = useState({ grade: "", gradeNotes: "" });
  const [form, setForm] = useState({ title: "", description: "", classId: "", dueDate: "" });
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: assignments = [], isLoading } = useQuery<Assignment[]>({
    queryKey: ["assignments"],
    queryFn: () => apiFetch("/assignments"),
  });

  const { data: classes = [] } = useQuery<ClassInfo[]>({
    queryKey: ["my-classes"],
    queryFn: () => apiFetch("/classes"),
  });

  const { data: submissions = [] } = useQuery<Submission[]>({
    queryKey: ["submissions", expanded],
    queryFn: () => apiFetch(`/assignments/${expanded}/submissions`),
    enabled: !!expanded,
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof form) => apiFetch("/assignments", {
      method: "POST",
      body: JSON.stringify({ ...data, classId: Number(data.classId) }),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["assignments"] });
      setShowCreate(false);
      setForm({ title: "", description: "", classId: "", dueDate: "" });
      toast({ title: "Assignment created" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/assignments/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["assignments"] }); toast({ title: "Assignment deleted" }); },
  });

  const gradeMutation = useMutation({
    mutationFn: ({ assignmentId, submissionId, data }: { assignmentId: number; submissionId: number; data: { grade: string; gradeNotes: string } }) =>
      apiFetch(`/assignments/${assignmentId}/submissions/${submissionId}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["submissions", expanded] });
      setGradeModal(null);
      setGradeForm({ grade: "", gradeNotes: "" });
      toast({ title: "Grade saved" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Assignments</h1>
          <p className="text-sm text-muted-foreground">{assignments.length} total across all classes</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> New Assignment
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : assignments.length === 0 ? (
        <div className="py-16 text-center">
          <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No assignments yet. Create one!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => (
            <div key={a.id} className="bg-card border border-card-border rounded-xl overflow-hidden">
              <div className="px-5 py-4 flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <h3 className="font-semibold text-foreground">{a.title}</h3>
                  </div>
                  {a.description && <p className="text-xs text-muted-foreground mb-2">{a.description}</p>}
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {a.className && <span className="px-2 py-0.5 bg-muted rounded-full">{a.className}</span>}
                    <span className="px-2 py-0.5 bg-muted rounded-full">Due: {new Date(a.dueDate).toLocaleDateString()}</span>
                    <span className="px-2 py-0.5 bg-muted rounded-full">{a.submissionCount} submissions</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => setExpanded(expanded === a.id ? null : a.id)}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-md border border-border hover:bg-muted transition-colors font-medium">
                    {expanded === a.id ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    Submissions
                  </button>
                  <button onClick={() => { if (confirm("Delete this assignment?")) deleteMutation.mutate(a.id); }}
                    className="text-muted-foreground hover:text-red-500 transition-colors p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {expanded === a.id && (
                <div className="border-t border-card-border bg-muted/20">
                  {submissions.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-muted-foreground">No submissions yet</p>
                  ) : (
                    <div className="divide-y divide-card-border">
                      {submissions.map((s) => (
                        <div key={s.id} className="px-5 py-3 flex items-start gap-4">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground">{s.studentName ?? `Student #${s.studentId}`}</p>
                            <p className="text-xs text-muted-foreground mb-1">Submitted {new Date(s.submittedAt).toLocaleString()}</p>
                            {s.content && <p className="text-xs text-foreground bg-muted/40 rounded px-2 py-1 line-clamp-2">{s.content}</p>}
                            {s.fileName && (
                              <div className="flex items-center gap-1 mt-1 text-xs text-primary">
                                <Paperclip className="w-3 h-3" />
                                <span>{s.fileName}</span>
                                {s.fileUrl && <a href={s.fileUrl} download={s.fileName} className="underline ml-1">Download</a>}
                              </div>
                            )}
                            {s.grade && (
                              <div className="mt-1 text-xs">
                                <span className="font-medium text-foreground">Grade: </span>
                                <span className="text-primary font-bold">{s.grade}</span>
                                {s.gradeNotes && <span className="text-muted-foreground ml-2">· {s.gradeNotes}</span>}
                              </div>
                            )}
                          </div>
                          <button onClick={() => { setGradeModal({ submissionId: s.id, studentName: s.studentName }); setGradeForm({ grade: s.grade ?? "", gradeNotes: s.gradeNotes ?? "" }); }}
                            className={cn("shrink-0 flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md font-medium transition-colors", s.grade ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700" : "bg-primary/10 text-primary hover:bg-primary/20")}>
                            {s.grade ? <CheckCircle className="w-3 h-3" /> : null}
                            {s.grade ? "Edit Grade" : "Grade"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-semibold mb-4">New Assignment</h3>
            <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Class</label>
                <select required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value="">Select class…</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.subject}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Title</label>
                <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Description (optional)</label>
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Due Date</label>
                <input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 flex items-center justify-center gap-2">
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grade modal */}
      {gradeModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-base font-semibold mb-1">Grade Submission</h3>
            {gradeModal.studentName && <p className="text-xs text-muted-foreground mb-4">{gradeModal.studentName}</p>}
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!expanded) return;
              gradeMutation.mutate({ assignmentId: expanded, submissionId: gradeModal.submissionId, data: gradeForm });
            }} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Grade (e.g. A, B+, 85/100)</label>
                <input type="text" required value={gradeForm.grade} onChange={(e) => setGradeForm({ ...gradeForm, grade: e.target.value })}
                  placeholder="A, B+, 90/100…"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Feedback (optional)</label>
                <textarea rows={3} value={gradeForm.gradeNotes} onChange={(e) => setGradeForm({ ...gradeForm, gradeNotes: e.target.value })}
                  placeholder="Great work! One area to improve…"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setGradeModal(null)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={gradeMutation.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 flex items-center justify-center gap-2">
                  {gradeMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Grade"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
