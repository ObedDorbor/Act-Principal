import { useState } from "react";
import { FileText, Upload, CheckCircle, Clock, Loader2 } from "lucide-react";
import { useListAssignments, useSubmitAssignment, getListAssignmentsQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function StudentAssignments() {
  const { user } = useAuth();
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [content, setContent] = useState("");

  const { data: assignments, isLoading } = useListAssignments();
  const submitAssignment = useSubmitAssignment();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const today = new Date().toISOString().split("T")[0];

  const handleSubmit = async (e: React.FormEvent, assignmentId: number) => {
    e.preventDefault();
    try {
      await submitAssignment.mutateAsync({ id: assignmentId, data: { content, studentId: user?.id } as any });
      queryClient.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
      setSubmittingId(null);
      setContent("");
      toast({ title: "Assignment submitted" });
    } catch {
      toast({ title: "Submission failed", variant: "destructive" });
    }
  };

  const upcoming = assignments?.filter((a) => a.dueDate >= today) ?? [];
  const past = assignments?.filter((a) => a.dueDate < today) ?? [];

  const AssignmentCard = ({ a }: { a: NonNullable<typeof assignments>[number] }) => {
    const isOverdue = a.dueDate < today;
    const daysUntil = Math.ceil((new Date(a.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    return (
      <div className="bg-card border border-card-border rounded-xl overflow-hidden" data-testid={`card-assignment-${a.id}`}>
        <div className="px-5 py-4">
          <div className="flex items-start gap-3">
            <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", isOverdue ? "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300" : "bg-primary/10 text-primary")}>
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{a.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{a.className ?? `Class #${a.classId}`}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className={cn("flex items-center gap-1 text-xs", isOverdue ? "text-red-500" : daysUntil <= 2 ? "text-amber-500" : "text-muted-foreground")}>
                    <Clock className="w-3 h-3" />
                    {isOverdue ? "Overdue" : daysUntil === 0 ? "Due today" : daysUntil === 1 ? "Due tomorrow" : `Due in ${daysUntil} days`}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{a.dueDate}</p>
                </div>
              </div>
              {a.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{a.description}</p>}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{a.submissionCount} submissions</span>
            <button
              onClick={() => {
                if (submittingId === a.id) { setSubmittingId(null); setContent(""); }
                else { setSubmittingId(a.id); setContent(""); }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary text-xs rounded-md font-medium hover:bg-primary hover:text-white transition-colors"
              data-testid={`button-submit-${a.id}`}
            >
              <Upload className="w-3 h-3" />
              Submit
            </button>
          </div>
        </div>

        {submittingId === a.id && (
          <div className="border-t border-border px-5 py-4 bg-muted/20">
            <form onSubmit={(e) => handleSubmit(e, a.id)} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Your submission</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  rows={6}
                  placeholder="Write your assignment here..."
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  data-testid="textarea-submission"
                />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setSubmittingId(null); setContent(""); }} className="px-3 py-2 text-xs rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={submitAssignment.isPending} className="flex items-center gap-2 px-3 py-2 bg-primary text-white text-xs rounded-md font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
                  {submitAssignment.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
                  Submit
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  };

  if (isLoading) return (
    <div className="space-y-4">
      <div className="h-6 w-32"><Skeleton className="h-6" /></div>
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Assignments</h1>
        <p className="text-sm text-muted-foreground">{upcoming.length} upcoming</p>
      </div>

      {upcoming.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Upcoming</h3>
          {upcoming.map((a) => <AssignmentCard key={a.id} a={a} />)}
        </div>
      )}

      {past.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Past</h3>
          {past.map((a) => <AssignmentCard key={a.id} a={a} />)}
        </div>
      )}

      {!upcoming.length && !past.length && (
        <div className="py-16 text-center">
          <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No assignments yet</p>
        </div>
      )}
    </div>
  );
}
