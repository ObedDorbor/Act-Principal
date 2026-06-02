import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/auth";
import "@/lib/api";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import AppShell from "@/components/layout/AppShell";

// Admin
import AdminDashboard from "@/pages/admin/dashboard";
import AdminUsers from "@/pages/admin/users";
import AdminClasses from "@/pages/admin/classes";
import AdminAuditLog from "@/pages/admin/audit-log";
import AdminAIUsage from "@/pages/admin/ai-usage";
import AdminMessages from "@/pages/admin/messages";
import AdminAnnouncements from "@/pages/admin/announcements";

// Teacher
import TeacherDashboard from "@/pages/teacher/dashboard";
import TeacherAttendance from "@/pages/teacher/attendance";
import TeacherExcuseNotes from "@/pages/teacher/excuse-notes";
import TeacherAssignments from "@/pages/teacher/assignments";
import TeacherGradebook from "@/pages/teacher/gradebook";
import TeacherAnalytics from "@/pages/teacher/analytics";
import TeacherMessages from "@/pages/teacher/messages";
import TeacherAnnouncements from "@/pages/teacher/announcements";
import TeacherProfile from "@/pages/teacher/profile";
import TeacherIntegrity from "@/pages/teacher/integrity";

// Student
import StudentDashboard from "@/pages/student/dashboard";
import StudentAttendance from "@/pages/student/attendance";
import StudentAssignments from "@/pages/student/assignments";
import StudentExcuseNotes from "@/pages/student/excuse-notes";
import StudentAITutor from "@/pages/student/ai-tutor";
import StudentGrades from "@/pages/student/grades";
import StudentMessages from "@/pages/student/messages";
import StudentAnnouncements from "@/pages/student/announcements";
import StudentProfile from "@/pages/student/profile";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30000, retry: 1 } },
});

function RoleRedirect() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  if (user?.role === "admin") setLocation("/admin/dashboard");
  else if (user?.role === "teacher") setLocation("/teacher/dashboard");
  else if (user?.role === "student") setLocation("/student/dashboard");
  return null;
}

function ProtectedRoutes() {
  const { user, isLoading } = useAuth();
  const [location, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">Loading SmartAttend...</p>
        </div>
      </div>
    );
  }

  if (!user && location !== "/login") {
    setLocation("/login");
    return null;
  }

  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/">
        {user ? <RoleRedirect /> : <LoginPage />}
      </Route>
      <Route>
        {user ? (
          <AppShell>
            <Switch>
              {/* Admin */}
              <Route path="/admin/dashboard" component={AdminDashboard} />
              <Route path="/admin/users" component={AdminUsers} />
              <Route path="/admin/classes" component={AdminClasses} />
              <Route path="/admin/messages" component={AdminMessages} />
              <Route path="/admin/announcements" component={AdminAnnouncements} />
              <Route path="/admin/audit-log" component={AdminAuditLog} />
              <Route path="/admin/ai-usage" component={AdminAIUsage} />

              {/* Teacher */}
              <Route path="/teacher/dashboard" component={TeacherDashboard} />
              <Route path="/teacher/gradebook" component={TeacherGradebook} />
              <Route path="/teacher/assignments" component={TeacherAssignments} />
              <Route path="/teacher/analytics" component={TeacherAnalytics} />
              <Route path="/teacher/attendance/:classId" component={TeacherAttendance} />
              <Route path="/teacher/attendance" component={TeacherAttendance} />
              <Route path="/teacher/excuse-notes" component={TeacherExcuseNotes} />
              <Route path="/teacher/messages" component={TeacherMessages} />
              <Route path="/teacher/announcements" component={TeacherAnnouncements} />
              <Route path="/teacher/profile" component={TeacherProfile} />
              <Route path="/teacher/integrity/:submissionId" component={TeacherIntegrity} />

              {/* Student */}
              <Route path="/student/dashboard" component={StudentDashboard} />
              <Route path="/student/attendance" component={StudentAttendance} />
              <Route path="/student/grades" component={StudentGrades} />
              <Route path="/student/assignments" component={StudentAssignments} />
              <Route path="/student/excuse-notes" component={StudentExcuseNotes} />
              <Route path="/student/messages" component={StudentMessages} />
              <Route path="/student/announcements" component={StudentAnnouncements} />
              <Route path="/student/ai-tutor" component={StudentAITutor} />
              <Route path="/student/profile" component={StudentProfile} />

              <Route component={NotFound} />
            </Switch>
          </AppShell>
        ) : (
          <LoginPage />
        )}
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <ProtectedRoutes />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
