import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { Users, Plus, Trash2, Loader2, Search, UserCheck, GraduationCap, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface User { id: number; name: string; email: string | null; role: string; studentId: string | null; department: string | null; createdAt: string }

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300",
  teacher: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300",
  student: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300",
};

const ROLE_ICONS = { admin: ShieldCheck, teacher: UserCheck, student: GraduationCap };

const emptyForm = { name: "", role: "student" as "student" | "teacher" | "admin", password: "password", email: "", studentId: "", department: "" };

export default function AdminUsers() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["users", roleFilter, search],
    queryFn: () => {
      const params = new URLSearchParams();
      if (roleFilter) params.set("role", roleFilter);
      if (search) params.set("search", search);
      return apiFetch(`/users?${params}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof form) => apiFetch("/users", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: (newUser: unknown) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      setShowCreate(false);
      setForm(emptyForm);
      const u = newUser as User;
      toast({ title: `${u.name} added as ${u.role}` });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/users/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast({ title: "User removed" }); },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const roleCount = (r: string) => users.filter((u) => u.role === r).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><Users className="w-5 h-5 text-primary" /> User Management</h1>
          <p className="text-sm text-muted-foreground">Manage all students, teachers, and admins</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> Add User
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {(["admin", "teacher", "student"] as const).map((r) => {
          const Icon = ROLE_ICONS[r];
          return (
            <div key={r} className="bg-card border border-card-border rounded-xl p-4 flex items-center gap-3">
              <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", r === "admin" ? "bg-purple-100 dark:bg-purple-900/40" : r === "teacher" ? "bg-blue-100 dark:bg-blue-900/40" : "bg-emerald-100 dark:bg-emerald-900/40")}>
                <Icon className={cn("w-4 h-4", r === "admin" ? "text-purple-600" : r === "teacher" ? "text-blue-600" : "text-emerald-600")} />
              </div>
              <div>
                <p className="text-xl font-bold text-foreground">{roleCount(r)}</p>
                <p className="text-xs text-muted-foreground capitalize">{r}{roleCount(r) !== 1 ? "s" : ""}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input type="text" placeholder="Search name or ID…" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">All roles</option>
          <option value="admin">Admin</option>
          <option value="teacher">Teacher</option>
          <option value="student">Student</option>
        </select>
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-card-border bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Name</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Role</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Login ID</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Department</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-card-border last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">{u.name.charAt(0)}</div>
                        <span className="font-medium text-foreground">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize", ROLE_COLORS[u.role])}>{u.role}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{u.studentId ?? u.email ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{u.department ?? "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => { if (confirm(`Remove ${u.name}?`)) deleteMutation.mutate(u.id); }}
                        className="text-muted-foreground hover:text-red-500 transition-colors p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {users.length === 0 && <div className="py-10 text-center text-muted-foreground text-sm">No users found</div>}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-semibold mb-1">Add New User</h3>
            <p className="text-xs text-muted-foreground mb-4">
              {form.role === "student" ? "Students log in with their Student ID + password" : "Others log in with email + password"}
            </p>
            <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Role</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Full Name</label>
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              {form.role === "student" ? (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Student ID (used to log in)</label>
                  <input type="text" required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                    placeholder="e.g. STU013"
                    className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
              ) : (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Email (used to log in)</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="teacher@school.edu"
                    className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Department (optional)</label>
                  <input type="text" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Initial Password</label>
                  <input type="text" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => { setShowCreate(false); setForm(emptyForm); }} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 flex items-center justify-center gap-2">
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
