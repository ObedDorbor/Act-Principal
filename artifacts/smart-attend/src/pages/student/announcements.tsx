import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { Megaphone, Loader2, Bell } from "lucide-react";
import { cn } from "@/lib/utils";

interface Announcement { id: number; title: string; body: string; targetRole: string; type: string; classId: number | null; createdAt: string; authorName?: string }

const TYPE_COLORS: Record<string, string> = {
  general: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300",
  quiz: "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300",
  test: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300",
  assignment: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300",
  meeting: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300",
};

const TYPE_ICONS: Record<string, string> = { quiz: "📝", test: "📋", assignment: "📌", meeting: "👥", general: "📢" };

export default function StudentAnnouncements() {
  const { data: announcements = [], isLoading } = useQuery<Announcement[]>({
    queryKey: ["announcements"],
    queryFn: () => apiFetch("/announcements"),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><Megaphone className="w-5 h-5 text-primary" /> Announcements</h1>
        <p className="text-sm text-muted-foreground">Reminders and notices from your teachers</p>
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : announcements.length === 0 ? (
        <div className="py-16 text-center">
          <Bell className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No announcements yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="bg-card border border-card-border rounded-xl p-5">
              <div className="flex items-start gap-4">
                <div className="text-2xl shrink-0 mt-0.5">{TYPE_ICONS[a.type] ?? "📢"}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize", TYPE_COLORS[a.type] ?? TYPE_COLORS.general)}>{a.type}</span>
                    <span className="text-xs text-muted-foreground">{a.authorName} · {new Date(a.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h3 className="font-semibold text-foreground mb-1">{a.title}</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{a.body}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
