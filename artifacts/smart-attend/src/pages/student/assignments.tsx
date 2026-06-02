import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { FileText, Upload, CheckCircle, Clock, Loader2, Paperclip, X } from "lucide-react";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Assignment { id: number; title: string; description?: string; classId: number; className?: string; dueDate: string; submissionCount: number }
interface Submission { id: number; assignmentId: number; studentId: number; content: string; fileUrl?: string; fileName?: string; grade?: string; gradeNotes?: string; submittedAt: string }

export default function StudentAssignments() {
  const { user } = useAuth();
  const [submitModal, setSubmitModal] = useState<Assignment | null>(null);
  const [content, setContent] = useState("");
  const [file, setFile] = useState<{ url: string; name: string; type: string } | null>(null);
  const [submittedIds, setSubmittedIds] = useState<Set<number>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: assignments = [], isLoading } = useQuery<Assignment[]>({
    queryKey: ["assignments"],
    queryFn: () => apiFetch("/assignments"),
  });

  const { data: mySubmissions = [] } = useQuery<Submission[]>({
    queryKey: ["my-submissions"],
    queryFn: async () => {
      const results = await Promise.allSettled(
        assignments.map((a) => apiFetch<Submission[]>(`/assignments/${a.id}/submissions`)),
      );
      return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    },
    enabled: assignments.length > 0,
  });

  const submittedMap = new Map(mySubmissions.map((s) => [s.assignmentId, s]));

  const submitMutation = useMutation({
    mutationFn: ({ assignmentId, body }: { assignmentId: number; body: object }) =>
      apiFetch(`/assignments/${assignmentId}/submissions`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["my-submissions"] });
      setSubmittedIds((prev) => new Set([...prev, vars.assignmentId]));
      setSubmitModal(null);
      setContent("");
      setFile(null);
      toast({ title: "Assignment submitted!" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast({ title: "File too large (max 5MB)", variant: "destructive" }); return; }
    const reader = new FileReader();
    reader.onload = (ev) => setFile({ url: ev.target?.result as string, name: f.name, type: f.type });
    reader.readAsDataURL(f);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitModal) return;
    if (!content.trim() && !file) { toast({ title: "Please write a response or upload a file", variant: "destructive" }); return; }
    submitMutation.mutate({
      assignmentId: submitModal.id,
      body: { content: content.trim(), fileUrl: file?.url, fileName: file?.name, fileType: file?.type },
    });
  };

  const isOverdue = (dueDate: string) => new Date(dueDate) < new Date();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">Assignments</h1>
        <p className="text-sm text-muted-foreground">{assignments.filter((a) => !submittedMap.has(a.id) && !submittedIds.has(a.id)).length} pending</p>
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : assignments.length === 0 ? (
        <div className="py-16 text-center">
          <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No assignments yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => {
            const sub = submittedMap.get(a.id);
            const submitted = !!sub || submittedIds.has(a.id);
            const overdue = isOverdue(a.dueDate) && !submitted;

            return (
              <div key={a.id} className={cn("bg-card border border-card-border rounded-xl p-5", overdue && "border-red-400/40")}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {submitted ? (
                        <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Clock className={cn("w-4 h-4 shrink-0", overdue ? "text-red-500" : "text-amber-500")} />
                      )}
                      <h3 className="font-semibold text-foreground text-sm">{a.title}</h3>
                    </div>
                    {a.description && <p className="text-xs text-muted-foreground mb-2">{a.description}</p>}
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {a.className && <span className="px-2 py-0.5 bg-muted rounded-full">{a.className}</span>}
                      <span className={cn("px-2 py-0.5 rounded-full", overdue ? "bg-red-100 dark:bg-red-900/40 text-red-600" : "bg-muted")}>
                        Due: {new Date(a.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                    {sub?.grade && (
                      <div className="mt-2 text-xs">
                        <span className="font-medium text-foreground">Grade: </span>
                        <span className="text-primary font-bold">{sub.grade}</span>
                        {sub.gradeNotes && <span className="text-muted-foreground ml-2">· {sub.gradeNotes}</span>}
                      </div>
                    )}
                  </div>
                  {!submitted && (
                    <button onClick={() => { setSubmitModal(a); setContent(""); setFile(null); }}
                      className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-xs rounded-md font-medium hover:opacity-90 transition-opacity">
                      <Upload className="w-3.5 h-3.5" /> Submit
                    </button>
                  )}
                  {submitted && (
                    <span className="shrink-0 text-xs px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 font-medium">Submitted</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {submitModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-base font-semibold mb-1">{submitModal.title}</h3>
            <p className="text-xs text-muted-foreground mb-4">Due: {new Date(submitModal.dueDate).toLocaleDateString()}</p>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Your Response (optional if uploading a file)</label>
                <textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your answer here…"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Attach File (optional, max 5MB)</label>
                <div className="mt-1">
                  {file ? (
                    <div className="flex items-center gap-2 px-3 py-2 border border-input rounded-md bg-muted/30">
                      <Paperclip className="w-4 h-4 text-primary shrink-0" />
                      <span className="text-sm text-foreground flex-1 truncate">{file.name}</span>
                      <button type="button" onClick={() => setFile(null)} className="text-muted-foreground hover:text-red-500"><X className="w-4 h-4" /></button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => fileRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2 py-2 border border-dashed border-input rounded-md text-sm text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors">
                      <Paperclip className="w-4 h-4" /> Choose file
                    </button>
                  )}
                  <input ref={fileRef} type="file" className="hidden" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" onChange={handleFile} />
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setSubmitModal(null)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={submitMutation.isPending}
                  className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 flex items-center justify-center gap-2">
                  {submitMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
