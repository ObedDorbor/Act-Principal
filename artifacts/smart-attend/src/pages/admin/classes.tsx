import { useState } from "react";
import { Plus, Trash2, Users, BookOpen, Loader2 } from "lucide-react";
import { useListClasses, useCreateClass, useDeleteClass, useListUsers, getListClassesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

export default function AdminClasses() {
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", subject: "", teacherId: 0, schedule: "", room: "" });

  const { data: classes, isLoading } = useListClasses();
  const { data: teachers } = useListUsers({ role: "teacher" });
  const createClass = useCreateClass();
  const deleteClass = useDeleteClass();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.teacherId) { toast({ title: "Select a teacher", variant: "destructive" }); return; }
    try {
      await createClass.mutateAsync({ data: { ...form, schedule: form.schedule || undefined, room: form.room || undefined } });
      queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
      setShowCreate(false);
      setForm({ name: "", subject: "", teacherId: 0, schedule: "", room: "" });
      toast({ title: "Class created" });
    } catch {
      toast({ title: "Failed to create class", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete class "${name}"?`)) return;
    try {
      await deleteClass.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
      toast({ title: "Class deleted" });
    } catch {
      toast({ title: "Failed to delete class", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Classes</h1>
          <p className="text-sm text-muted-foreground">{classes?.length ?? 0} active classes</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:opacity-90 transition-opacity"
          data-testid="button-create-class"
        >
          <Plus className="w-4 h-4" /> New Class
        </button>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-semibold mb-4">Create New Class</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              {[
                { label: "Class Name", key: "name", type: "text", required: true },
                { label: "Subject", key: "subject", type: "text", required: true },
                { label: "Schedule (e.g. Mon/Wed 9:00)", key: "schedule", type: "text", required: false },
                { label: "Room", key: "room", type: "text", required: false },
              ].map((f) => (
                <div key={f.key}>
                  <label className="text-xs font-medium text-muted-foreground">{f.label}</label>
                  <input
                    type={f.type}
                    required={f.required}
                    value={(form as any)[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    data-testid={`input-class-${f.key}`}
                  />
                </div>
              ))}
              <div>
                <label className="text-xs font-medium text-muted-foreground">Teacher</label>
                <select
                  required
                  value={form.teacherId || ""}
                  onChange={(e) => setForm({ ...form, teacherId: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="select-class-teacher"
                >
                  <option value="">Select teacher...</option>
                  {teachers?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={createClass.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                  {createClass.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)
        ) : classes?.length === 0 ? (
          <div className="col-span-full py-16 text-center text-muted-foreground">
            <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No classes yet. Create one to get started.</p>
          </div>
        ) : (
          classes?.map((cls) => (
            <div key={cls.id} className="bg-card border border-card-border rounded-xl p-5 relative group" data-testid={`card-class-${cls.id}`}>
              <button
                onClick={() => handleDelete(cls.id, cls.name)}
                className="absolute top-3 right-3 p-1.5 rounded-md opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all"
                data-testid={`button-delete-class-${cls.id}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-3">
                <BookOpen className="w-4.5 h-4.5" />
              </div>
              <h3 className="font-semibold text-foreground text-sm">{cls.name}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">{cls.subject}</p>
              <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="w-3.5 h-3.5" />
                  {cls.studentCount} students
                </div>
                {cls.room && <span className="text-xs text-muted-foreground">{cls.room}</span>}
              </div>
              {cls.teacherName && (
                <p className="text-xs text-muted-foreground mt-1.5">Teacher: {cls.teacherName}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
