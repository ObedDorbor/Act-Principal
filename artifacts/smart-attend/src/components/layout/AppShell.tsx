import { ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/auth";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, BookOpen, ClipboardList, Bot, BarChart3,
  FileText, CheckSquare, ShieldCheck, Zap, Menu, X, LogOut,
  GraduationCap, CalendarCheck, Inbox, Moon, Sun, MessageSquare,
  Megaphone, BookMarked, LineChart, UserCircle, PlusCircle
} from "lucide-react";

const ADMIN_NAV = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Classes", href: "/admin/classes", icon: BookOpen },
  { label: "Messages", href: "/admin/messages", icon: MessageSquare },
  { label: "Announcements", href: "/admin/announcements", icon: Megaphone },
  { label: "Audit Log", href: "/admin/audit-log", icon: ShieldCheck },
  { label: "AI Usage", href: "/admin/ai-usage", icon: Zap },
];

const TEACHER_NAV = [
  { label: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
  { label: "Grade Book", href: "/teacher/gradebook", icon: BookMarked },
  { label: "Assignments", href: "/teacher/assignments", icon: ClipboardList },
  { label: "Analytics", href: "/teacher/analytics", icon: LineChart },
  { label: "Attendance", href: "/teacher/attendance", icon: CalendarCheck },
  { label: "Excuse Notes", href: "/teacher/excuse-notes", icon: FileText },
  { label: "Messages", href: "/teacher/messages", icon: MessageSquare },
  { label: "Announcements", href: "/teacher/announcements", icon: Megaphone },
  { label: "Profile", href: "/teacher/profile", icon: UserCircle },
];

const STUDENT_NAV = [
  { label: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard },
  { label: "Attendance", href: "/student/attendance", icon: CalendarCheck },
  { label: "Grades", href: "/student/grades", icon: BookMarked },
  { label: "Assignments", href: "/student/assignments", icon: ClipboardList },
  { label: "Excuse Notes", href: "/student/excuse-notes", icon: FileText },
  { label: "Messages", href: "/student/messages", icon: MessageSquare },
  { label: "Announcements", href: "/student/announcements", icon: Megaphone },
  { label: "AI Tutor", href: "/student/ai-tutor", icon: Bot },
  { label: "Profile", href: "/student/profile", icon: UserCircle },
];

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-purple-500/20 text-purple-300",
  teacher: "bg-blue-500/20 text-blue-300",
  student: "bg-emerald-500/20 text-emerald-300",
};

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  const nav = user?.role === "admin" ? ADMIN_NAV : user?.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("sa_theme", next ? "dark" : "light");
  };

  const displayName = user ? (user as { nickname?: string | null }).nickname ?? user.name : "";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className={cn("flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300 ease-in-out shrink-0", collapsed ? "w-14" : "w-60")}>
        <div className="flex items-center border-b border-sidebar-border h-14 px-3 gap-3 shrink-0">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          {!collapsed && <span className="font-semibold text-white tracking-tight text-sm truncate">SmartAttend</span>}
          <button onClick={() => setCollapsed(!collapsed)} className="ml-auto text-sidebar-foreground/50 hover:text-sidebar-foreground transition-colors">
            {collapsed ? <Menu className="w-4 h-4" /> : <X className="w-4 h-4" />}
          </button>
        </div>

        {!collapsed && user && (
          <div className="px-3 py-2 shrink-0">
            <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize", ROLE_COLORS[user.role])}>
              {user.role}
            </span>
          </div>
        )}

        <nav className="flex-1 py-2 overflow-y-auto px-2 space-y-0.5">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = location === item.href || location.startsWith(item.href + "/");
            return (
              <Link key={item.href} href={item.href}
                className={cn("flex items-center gap-3 px-2 py-2 rounded-md text-sm font-medium transition-all duration-150 group",
                  active ? "bg-sidebar-primary text-white" : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")}>
                <Icon className={cn("w-4 h-4 shrink-0", active ? "text-white" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground")} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border px-2 py-2 shrink-0 space-y-1">
          {!collapsed && user && (
            <div className="px-2 py-1.5 mb-1">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} className="w-7 h-7 rounded-full object-cover inline-block mr-2" />
              ) : (
                <span className="inline-flex w-7 h-7 rounded-full bg-primary items-center justify-center text-xs font-semibold text-white mr-2">
                  {user.name.charAt(0)}
                </span>
              )}
              <span className="text-xs font-medium text-sidebar-foreground/80 truncate">{displayName}</span>
            </div>
          )}
          <button onClick={toggleDark} className="w-full flex items-center gap-3 px-2 py-2 rounded-md text-sm text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors">
            {dark ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
            {!collapsed && <span>{dark ? "Light mode" : "Dark mode"}</span>}
          </button>
          <button onClick={logout} className="w-full flex items-center gap-3 px-2 py-2 rounded-md text-sm text-sidebar-foreground/60 hover:bg-red-500/20 hover:text-red-400 transition-colors">
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="h-14 border-b border-border bg-card/50 flex items-center px-6 gap-4 shrink-0">
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-semibold text-foreground truncate">
              {nav.find((n) => location === n.href || location.startsWith(n.href + "/"))?.label ?? "SmartAttend"}
            </h1>
          </div>
          {user && (
            <div className="flex items-center gap-2 shrink-0">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} className="w-7 h-7 rounded-full object-cover" />
              ) : (
                <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-xs font-semibold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden sm:block">
                <p className="text-xs font-medium text-foreground">{displayName}</p>
                <p className="text-xs text-muted-foreground">{user.email ?? user.studentId ?? ""}</p>
              </div>
            </div>
          )}
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
