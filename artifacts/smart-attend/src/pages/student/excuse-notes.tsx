import { useState } from "react";
import { FileText, Plus, Clock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useListExcuseNotes, useSubmitExcuseNote, getListExcuseNotesQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const STATUS_CONFIG: Record<string, { icon: typeof Clock; color: string; bg: string }> = {
  pending: { icon: Clock, color: "text-amber-500", bg: "bg-amber-100 dark:bg-amber-900/40" },
  approved: { icon: CheckCircle, color: "text-emerald-500", bg: "bg-emerald-100 dark:bg-emerald-900/40" },
  rejected: { icon: XCircle, color: "text-red-500", bg: "bg-red-100 dark:bg-red-900/40" },
};

export default function StudentExcuseNotes() {
  const { user } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ date: "", reason: "" });

  const { data: notes, isLoading } = useListExcuseNotes({ studentId: user?.id }, {
    query: { queryKey: getListExcuseNotesQueryKey({ studentId: user?.id }) },
  });
  const submitNote = useSubmitExcuseNote();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitNote.mutateAsync({ data: { date: form.date, reason: form.reason } });
      queryClient.invalidateQueries({ queryKey: getListExcuseNotesQueryKey() });
      setShowCreate(false);
      setForm({ date: "", reason: "" });
      toast({ title: "Excuse note submitted" });
    } catch {
      toast({ title: "Failed to submit excuse note", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Excuse Notes</h1>
          <p className="text-sm text-muted-foreground">{notes?.filter((n) => n.status === "pending").length ?? 0} pending</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:opacity-90 transition-opacity"
          data-testid="button-new-excuse-note"
        >
          <Plus className="w-4 h-4" /> New Note
        </button>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-semibold mb-4">Submit Excuse Note</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Absence Date</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="input-excuse-date"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Reason</label>
                <textarea
                  required
                  rows={4}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Explain your absence..."
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  data-testid="textarea-excuse-reason"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={submitNote.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                  {submitNote.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : notes?.length === 0 ? (
        <div className="py-16 text-center">
          <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No excuse notes submitted yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes?.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((note) => {
            const cfg = STATUS_CONFIG[note.status];
            const Icon = cfg.icon;
            return (
              <div key={note.id} className="bg-card border border-card-border rounded-xl p-5" data-testid={`card-note-${note.id}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <div className={cn("w-6 h-6 rounded-full flex items-center justify-center", cfg.bg)}>
                        <Icon className={cn("w-3.5 h-3.5", cfg.color)} />
                      </div>
                      <span className={cn("text-xs font-medium capitalize", cfg.color)}>{note.status}</span>
                      <span className="text-xs text-muted-foreground">· {note.date}</span>
                    </div>
                    <p className="text-sm text-foreground">{note.reason}</p>
                    {note.reviewNote && (
                      <div className="mt-3 px-3 py-2 bg-muted/40 rounded-md">
                        <p className="text-xs font-medium text-muted-foreground mb-0.5">Reviewer's note:</p>
                        <p className="text-xs text-foreground">{note.reviewNote}</p>
                      </div>
                    )}
                  </div>
                  <div className="text-right text-xs text-muted-foreground shrink-0">
                    {new Date(note.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
