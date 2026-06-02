import { Shield, Clock } from "lucide-react";
import { useListAuditLog } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";

const ACTION_COLORS: Record<string, string> = {
  create_user: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  delete_user: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  create_class: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  delete_class: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  bulk_mark_attendance: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
  override_attendance: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  review_excuse_note: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
};

export default function AdminAuditLog() {
  const { data: entries, isLoading } = useListAuditLog({ limit: 100 });

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <Shield className="w-4.5 h-4.5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Audit Log</h1>
          <p className="text-sm text-muted-foreground">Track all administrative actions and manual overrides</p>
        </div>
      </div>

      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        <div className="border-b border-border px-5 py-3 bg-muted/20">
          <p className="text-xs text-muted-foreground font-medium">{entries?.length ?? 0} entries</p>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
          </div>
        ) : entries?.length === 0 ? (
          <div className="py-16 text-center">
            <Shield className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">No audit entries yet</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {entries?.map((entry) => (
              <div key={entry.id} className="flex items-start gap-4 px-5 py-3.5 hover:bg-muted/20 transition-colors" data-testid={`row-audit-${entry.id}`}>
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${ACTION_COLORS[entry.action] ?? "bg-muted text-muted-foreground"}`}>
                    {entry.action.replace(/_/g, " ")}
                  </span>
                  <span className="text-sm text-foreground truncate">{entry.details ?? `${entry.targetType} #${entry.targetId}`}</span>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <p className="text-xs font-medium text-foreground">{entry.performedByName ?? `User #${entry.performedBy}`}</p>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground justify-end">
                    <Clock className="w-3 h-3" />
                    {new Date(entry.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
