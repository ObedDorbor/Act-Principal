import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { useAuth } from "@/contexts/auth";
import { UserCircle, Camera, Loader2, Save, KeyRound } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function TeacherProfile() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: user?.name ?? "",
    nickname: user?.nickname ?? "",
    pronouns: user?.pronouns ?? "",
    department: user?.department ?? "",
    avatarUrl: user?.avatarUrl ?? "",
  });
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });

  const profileMutation = useMutation({
    mutationFn: (data: typeof form) => apiFetch(`/users/${user?.id}/profile`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { refreshUser(); toast({ title: "Profile updated" }); },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const pwMutation = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      apiFetch(`/users/${user?.id}/change-password`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { setPwForm({ currentPassword: "", newPassword: "", confirm: "" }); toast({ title: "Password changed" }); },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const handleAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setForm((f) => ({ ...f, avatarUrl: ev.target?.result as string }));
    reader.readAsDataURL(file);
  };

  const handlePwSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirm) { toast({ title: "Passwords do not match", variant: "destructive" }); return; }
    pwMutation.mutate({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><UserCircle className="w-5 h-5 text-primary" /> My Profile</h1>
        <p className="text-sm text-muted-foreground">Update your display information and password</p>
      </div>

      {/* Avatar */}
      <div className="bg-card border border-card-border rounded-xl p-6">
        <h2 className="text-sm font-semibold mb-4">Profile Picture</h2>
        <div className="flex items-center gap-5">
          <div className="relative shrink-0">
            {form.avatarUrl ? (
              <img src={form.avatarUrl} className="w-20 h-20 rounded-full object-cover" />
            ) : (
              <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center text-2xl font-bold text-white">
                {user?.name.charAt(0).toUpperCase()}
              </div>
            )}
            <button onClick={() => fileRef.current?.click()} className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-md hover:opacity-90">
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatar} />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">{user?.name}</p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role} · {user?.email}</p>
            <button onClick={() => fileRef.current?.click()} className="mt-2 text-xs text-primary hover:underline">Change photo</button>
          </div>
        </div>
      </div>

      {/* Profile form */}
      <div className="bg-card border border-card-border rounded-xl p-6">
        <h2 className="text-sm font-semibold mb-4">Personal Information</h2>
        <form onSubmit={(e) => { e.preventDefault(); profileMutation.mutate(form); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Full Name</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Nickname (optional)</label>
              <input type="text" value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                placeholder="What should students call you?"
                className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Pronouns (optional)</label>
              <input type="text" value={form.pronouns} onChange={(e) => setForm({ ...form, pronouns: e.target.value })}
                placeholder="e.g. he/him, she/her, they/them"
                className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Department</label>
              <input type="text" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={profileMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm rounded-md font-medium hover:opacity-90 transition-opacity">
              {profileMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Profile
            </button>
          </div>
        </form>
      </div>

      {/* Password */}
      <div className="bg-card border border-card-border rounded-xl p-6">
        <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"><KeyRound className="w-4 h-4" /> Change Password</h2>
        <form onSubmit={handlePwSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Current Password</label>
            <input type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">New Password</label>
              <input type="password" required value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Confirm Password</label>
              <input type="password" required value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={pwMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm rounded-md font-medium hover:opacity-90 transition-opacity">
              {pwMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
