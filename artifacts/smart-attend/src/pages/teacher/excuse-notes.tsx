import { useState } from "react";
import { Inbox, CheckCircle, XCircle, Clock, Loader2 } from "lucide-react";
import { useListExcuseNotes, useReviewExcuseNote, getListExcuseNotesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

export default function TeacherExcuseNotes() {
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "">("");
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const { data: notes, isLoading } = useListExcuseNotes(
    { status: filter || undefined },
    { query: { queryKey: getListExcuseNotesQueryKey({ status: filter || undefined }) } }
  );
  const reviewMutation = useReviewExcuseNote();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleReview = async (id: number, status: "approved" | "rejected") => {
    try {
      await reviewMutation.mutateAsync({ id, data: { status, reviewNote: reviewNote || undefined } });
      queryClient.invalidateQueries({ queryKey: getListExcuseNotesQueryKey() });
      setReviewingId(null);
      setReviewNote("");
      toast({ title: `Excuse note ${status}` });
    } catch {
      toast({ title: "Failed to review excuse note", variant: "destructive" });
    }
  };

  const pending = notes?.filter((n) => n.status === "pending") ?? [];
  const other = notes?.filter((n) => n.status !== "pending") ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Excuse Notes</h1>
          <p className="text-sm text-muted-foreground">{pending.length} pending review</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as any)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          data-testid="select-filter-status"
        >
          <option value="">All notes</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : notes?.length === 0 ? (
        <div className="py-16 text-center">
          <Inbox className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No excuse notes {filter ? `with status "${filter}"` : "yet"}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes?.map((note) => (
            <div key={note.id} className="bg-card border border-card-border rounded-xl p-5" data-testid={`card-note-${note.id}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-semibold text-foreground">{note.studentName ?? `Student #${note.studentId}`}</p>
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", STATUS_STYLES[note.status])}>
                      {note.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">Absence date: {note.date}</p>
                  <p className="text-sm text-foreground">{note.reason}</p>
                  {note.reviewNote && (
                    <p className="text-xs text-muted-foreground mt-2 italic">Review note: {note.reviewNote}</p>
                  )}
                </div>
                {note.status === "pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    {reviewingId === note.id ? (
                      <button onClick={() => { setReviewingId(null); setReviewNote(""); }} className="text-xs px-2 py-1 rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                    ) : (
                      <button onClick={() => setReviewingId(note.id)} className="text-xs px-2 py-1 rounded-md border border-border hover:bg-muted transition-colors flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Review
                      </button>
                    )}
                  </div>
                )}
              </div>

              {reviewingId === note.id && (
                <div className="mt-4 pt-4 border-t border-border space-y-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Review Note (optional)</label>
                    <textarea
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      rows={2}
                      placeholder="Add a note for the student..."
                      className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                      data-testid="input-review-note"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleReview(note.id, "approved")}
                      disabled={reviewMutation.isPending}
                      className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500 text-white text-xs rounded-md font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                      data-testid={`button-approve-${note.id}`}
                    >
                      {reviewMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
                      Approve
                    </button>
                    <button
                      onClick={() => handleReview(note.id, "rejected")}
                      disabled={reviewMutation.isPending}
                      className="flex items-center gap-1.5 px-3 py-2 bg-red-500 text-white text-xs rounded-md font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                      data-testid={`button-reject-${note.id}`}
                    >
                      {reviewMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />}
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
