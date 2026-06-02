import { useState } from "react";
import { Plus, FileText, Users, Trash2, Loader2, ChevronDown, ChevronRight } from "lucide-react";
import {
  useListAssignments, useCreateAssignment, useDeleteAssignment,
  useListSubmissions, useListClasses, getListAssignmentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

export default function TeacherAssignments() {
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", classId: 0, dueDate: "" });
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data: assignments, isLoading } = useListAssignments();
  const { data: classes } = useListClasses();
  const createAssignment = useCreateAssignment();
  const deleteAssignment = useDeleteAssignment();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.classId) { toast({ title: "Select a class", variant: "destructive" }); return; }
    try {
      await createAssignment.mutateAsync({ data: { ...form, description: form.description || undefined } });
      queryClient.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
      setShowCreate(false);
      setForm({ title: "", description: "", classId: 0, dueDate: "" });
      toast({ title: "Assignment created" });
    } catch {
      toast({ title: "Failed to create assignment", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number, title: string) => {
    if (!confirm(`Delete "${title}"?`)) return;
    try {
      await deleteAssignment.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
      toast({ title: "Assignment deleted" });
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  };

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Assignments</h1>
          <p className="text-sm text-muted-foreground">{assignments?.length ?? 0} total</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:opacity-90 transition-opacity"
          data-testid="button-create-assignment"
        >
          <Plus className="w-4 h-4" /> New Assignment
        </button>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-semibold mb-4">Create Assignment</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Title</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="input-assignment-title" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Description</label>
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  data-testid="input-assignment-description" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Class</label>
                <select required value={form.classId || ""} onChange={(e) => setForm({ ...form, classId: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="select-assignment-class">
                  <option value="">Select class...</option>
                  {classes?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Due Date</label>
                <input required type="date" min={today} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="input-assignment-duedate" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={createAssignment.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                  {createAssignment.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
        ) : assignments?.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">No assignments yet</p>
          </div>
        ) : (
          assignments?.map((a) => (
            <div key={a.id} className="bg-card border border-card-border rounded-xl overflow-hidden" data-testid={`card-assignment-${a.id}`}>
              <div
                className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-muted/20 transition-colors"
                onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.className ?? `Class #${a.classId}`} — Due {a.dueDate}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {a.submissionCount} submissions
                  </span>
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(a.id, a.title); }}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                    data-testid={`button-delete-assignment-${a.id}`}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  {expandedId === a.id ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                </div>
              </div>

              {expandedId === a.id && (
                <SubmissionsList assignmentId={a.id} />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function SubmissionsList({ assignmentId }: { assignmentId: number }) {
  const { data: submissions, isLoading } = useListSubmissions(assignmentId);

  if (isLoading) return <div className="px-5 pb-4 pt-2 border-t border-border"><Skeleton className="h-20" /></div>;
  if (!submissions?.length) return (
    <div className="px-5 pb-4 pt-3 border-t border-border text-xs text-muted-foreground text-center">No submissions yet</div>
  );

  return (
    <div className="border-t border-border">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-muted/30 border-b border-border">
            <th className="text-left px-5 py-2 font-medium text-muted-foreground">Student</th>
            <th className="text-left px-5 py-2 font-medium text-muted-foreground">Submitted</th>
            <th className="text-left px-5 py-2 font-medium text-muted-foreground">Grade</th>
            <th className="text-right px-5 py-2 font-medium text-muted-foreground">Integrity</th>
            <th className="text-right px-5 py-2 font-medium text-muted-foreground">Check</th>
          </tr>
        </thead>
        <tbody>
          {submissions.map((s) => (
            <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/10" data-testid={`row-submission-${s.id}`}>
              <td className="px-5 py-2.5 font-medium text-foreground">{s.studentName ?? `Student #${s.studentId}`}</td>
              <td className="px-5 py-2.5 text-muted-foreground">{new Date(s.submittedAt).toLocaleDateString()}</td>
              <td className="px-5 py-2.5">{s.grade ?? <span className="text-muted-foreground">—</span>}</td>
              <td className="px-5 py-2.5 text-right">
                {s.integrityScore != null ? (
                  <span className={`font-semibold ${s.integrityScore < 30 ? "text-emerald-500" : s.integrityScore < 60 ? "text-amber-500" : "text-red-500"}`}>
                    {s.integrityScore}%
                  </span>
                ) : <span className="text-muted-foreground">—</span>}
              </td>
              <td className="px-5 py-2.5 text-right">
                <Link href={`/teacher/integrity/${s.id}`} className="text-primary hover:underline" data-testid={`link-integrity-${s.id}`}>
                  Analyze
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
