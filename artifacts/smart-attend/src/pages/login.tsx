import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { GraduationCap, Eye, EyeOff, Loader2, User, KeyRound } from "lucide-react";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/hooks/use-toast";

const DEMO = {
  admin: { id: "admin@smartattend.edu", label: "admin@smartattend.edu" },
  teacher: { id: "teacher1@school.edu", label: "teacher1@school.edu" },
  student: { id: "STU001", label: "Student ID: STU001" },
};

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    if (user) {
      if (user.role === "admin") setLocation("/admin/dashboard");
      else if (user.role === "teacher") setLocation("/teacher/dashboard");
      else setLocation("/student/dashboard");
    }
  }, [user, setLocation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(identifier, password);
    } catch {
      toast({ title: "Login failed", description: "Invalid credentials", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: keyof typeof DEMO) => {
    setIdentifier(DEMO[role].id);
    setPassword("password");
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:flex-1 bg-sidebar items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-5">
          {Array.from({ length: 20 }).map((_, i) => (
            <div key={i} className="absolute rounded-full border border-white" style={{ width: `${(i + 1) * 40}px`, height: `${(i + 1) * 40}px`, left: "50%", top: "50%", transform: "translate(-50%, -50%)" }} />
          ))}
        </div>
        <div className="relative z-10 max-w-sm text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center mx-auto">
            <GraduationCap className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">SmartAttend</h1>
          <p className="text-sidebar-foreground/60 text-sm leading-relaxed">
            School management and smart attendance tracking for administrators, teachers, and students.
          </p>
          <div className="flex flex-col gap-2 pt-4">
            <div className="flex items-center gap-3 bg-white/5 rounded-lg px-3 py-2 text-left">
              <span className="w-2 h-2 rounded-full bg-purple-400" />
              <div><p className="text-xs font-medium text-white">Admin</p><p className="text-xs text-white/40">admin@smartattend.edu</p></div>
            </div>
            <div className="flex items-center gap-3 bg-white/5 rounded-lg px-3 py-2 text-left">
              <span className="w-2 h-2 rounded-full bg-blue-400" />
              <div><p className="text-xs font-medium text-white">Teachers</p><p className="text-xs text-white/40">teacher1@school.edu — teacher4@school.edu</p></div>
            </div>
            <div className="flex items-center gap-3 bg-white/5 rounded-lg px-3 py-2 text-left">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <div><p className="text-xs font-medium text-white">Students</p><p className="text-xs text-white/40">Student IDs: STU001 – STU012</p></div>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 mb-4 lg:hidden">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <GraduationCap className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold text-sm">SmartAttend</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Sign in</h2>
            <p className="text-sm text-muted-foreground">Use your email or student ID</p>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground font-medium">Quick demo access</p>
            <div className="flex gap-2">
              {(["admin", "teacher", "student"] as const).map((role) => (
                <button key={role} onClick={() => fillDemo(role)}
                  className="flex-1 text-xs py-1.5 rounded-md border border-border bg-muted hover:bg-accent transition-colors capitalize font-medium"
                  data-testid={`button-demo-${role}`}>
                  {role}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="identifier">Email or Student ID</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input id="identifier" type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="email@school.edu or STU001" required
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="input-email" />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="password">Password</label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input id="password" type={showPass ? "text" : "password"} value={password}
                  onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required
                  className="w-full pl-9 pr-10 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="input-password" />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  data-testid="button-toggle-password">
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
              data-testid="button-submit-login">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
