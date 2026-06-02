import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { Megaphone, Plus, Trash2, Loader2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Announcement { id: number; title: string; body: string; targetRole: string; type: string; classId: number | null; createdAt: string; authorName?: string }
interface ClassInfo { id: number; name: string }

const TYPE_COLORS: Record<string, string> = {
  general: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300",
  quiz: "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300",
  test: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300",
  assignment: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300",
  meeting: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300",
};

export default function TeacherAnnouncements() {
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", targetRole: "student", type: "general", classId: "" });
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: announcements = [], isLoading } = useQuery<Announcement[]>({
    queryKey: ["announcements"],
    queryFn: () => apiFetch("/announcements"),
  });

  const { data: classes = [] } = useQuery<ClassInfo[]>({
    queryKey: ["my-classes"],
    queryFn: () => apiFetch("/classes"),
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof form) => apiFetch("/announcements", {
      method: "POST",
      body: JSON.stringify({ ...data, classId: data.classId ? Number(data.classId) : undefined }),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements"] });
      setShowCreate(false);
      setForm({ title: "", body: "", targetRole: "student", type: "general", classId: "" });
      toast({ title: "Announcement posted" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/announcements/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["announcements"] }); toast({ title: "Announcement deleted" }); },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><Megaphone className="w-5 h-5 text-primary" /> Announcements</h1>
          <p className="text-sm text-muted-foreground">Post reminders for quizzes, tests, assignments, and more</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> New Announcement
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : announcements.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground text-sm">No announcements yet</div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="bg-card border border-card-border rounded-xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize", TYPE_COLORS[a.type] ?? TYPE_COLORS.general)}>{a.type}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium capitalize">→ {a.targetRole}</span>
                    <span className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h3 className="font-semibold text-foreground mb-1">{a.title}</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{a.body}</p>
                </div>
                <button onClick={() => deleteMutation.mutate(a.id)} className="text-muted-foreground hover:text-red-500 transition-colors shrink-0 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-base font-semibold mb-4">Create Announcement</h3>
            <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Title</label>
                <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Quiz tomorrow — Chapter 5"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Type</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                    {["general", "quiz", "test", "assignment", "meeting"].map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Target audience</label>
                  <select value={form.targetRole} onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="student">Students</option>
                    <option value="teacher">Teachers</option>
                    <option value="all">Everyone</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Class (optional)</label>
                <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value="">All classes</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Message</label>
                <textarea rows={4} required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
                  placeholder="Details of the announcement…"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 flex items-center justify-center gap-2">
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Post"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
