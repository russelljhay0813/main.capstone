import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { LogIn } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { loginUser } from "@/lib/api";
import { getStudentRegistrationStatus } from "@/lib/registration-status-checker";
import { FirstLoginPasswordChange } from "@/components/FirstLoginPasswordChange";
import bwestLogo from "@/assets/bwest-logo.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BWEST College — Academic & Financial Management System" },
      { name: "description", content: "Secure role-based academic and financial management system for BWEST College." },
    ],
  }),
  component: LoginPage,
});

const roleDashboardPaths: Record<string, string> = {
  student: "/dashboard/student",
  faculty: "/dashboard/faculty",
  finance: "/dashboard/finance",
  admin: "/dashboard/admin",
  registrar: "/dashboard/registrar",
};

function LoginPage() {
  const { loginAs, isAuthenticated, user: authUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [tempStudentData, setTempStudentData] = useState<{ id: string; studentId: string } | null>(null);

  useEffect(() => {
    const checkAndRedirect = async () => {
      if (!isAuthenticated || !authUser) return;

      // If password change is required, don't redirect yet
      if (authUser.role === "student" && authUser.requiresPasswordChange) {
        setTempStudentData({ id: authUser.id, studentId: authUser.studentId || authUser.id });
        setShowPasswordChange(true);
        return;
      }

      if (authUser.role === "student") {
        // Ensure we have up-to-date registration status from registrations store
        try {
          const status = await getStudentRegistrationStatus(authUser.email);
          const destination = status === "approved" ? "/dashboard/student" : "/registration-wizard";
          navigate({ to: destination });
          return;
        } catch {
          // fallback to stored status
        }
      }

      const destination = authUser.role === "student"
        ? authUser.status === "approved"
          ? "/dashboard/student"
          : "/registration-wizard"
        : roleDashboardPaths[authUser.role] ?? "/";

      navigate({ to: destination });
    };

    checkAndRedirect();
  }, [isAuthenticated, authUser, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsBusy(true);

    try {
      const account = await loginUser({ email: email.trim(), password });

      // Check for first login password change requirement
      if (account.role === "student" && account.requiresPasswordChange) {
        setTempStudentData({ id: account.id, studentId: account.studentId || account.id });
        setShowPasswordChange(true);
        // We'll still "login" the user in the context, but the useEffect will keep the modal open
        loginAs(account);
        setIsBusy(false);
        return;
      }

      // Query latest registration status for students to avoid stale/incorrect redirects
      if (account.role === "student") {
        try {
          const status = await getStudentRegistrationStatus(account.email);
          if (status) {
            // normalize to same shape as other code expects
            (account as any).status = status === "approved" ? "approved" : status;
          }
        } catch {
          // ignore errors and fall back to whatever the account contains
        }
      }

      // If student and status is pending, block dashboard access and show message
      if (account.role === "student") {
        const status = await getStudentRegistrationStatus(account.email).catch(() => null);
        if (status === "pending") {
          // Redirect to application status page; do not persist login for pending applications
          navigate({ to: "/registration-status" });
          return;
        }

        // If approved, persist login normally
        if (status === "approved") {
          (account as any).status = "approved";
        }
      }

      loginAs(account);

      const destination = account.role === "student"
        ? account.status === "approved"
          ? "/dashboard/student"
          : "/registration-wizard"
        : roleDashboardPaths[account.role] ?? "/";

      navigate({ to: destination });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid email or password.";
      setError(message);
    } finally {
      setIsBusy(false);
    }
  };

  const handlePasswordChanged = () => {
    setShowPasswordChange(false);
    
    // After password is changed, we need to refresh the user state to clear requiresPasswordChange
    if (authUser) {
      const updatedUser = { ...authUser, requiresPasswordChange: false };
      loginAs(updatedUser);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-lg"
      >
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 h-20 w-20 overflow-hidden rounded-2xl shadow-lg">
            <img src={bwestLogo} alt="BWEST College logo" className="h-full w-full object-cover" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-foreground">BWEST College</h1>
          <p className="mt-1 text-sm text-muted-foreground">Academic & Financial Management System</p>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-foreground">Login</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Enter your assigned email or username and password.</p>
          <form onSubmit={handleLogin} className="mt-4 space-y-3">
            <input
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address or username"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <LogIn className="h-4 w-4" /> Sign In
            </button>
          </form>
        </div>
      </motion.div>

      {/* First Login Password Change Modal */}
      {showPasswordChange && tempStudentData && (
        <FirstLoginPasswordChange
          studentId={tempStudentData.studentId}
          onPasswordChanged={handlePasswordChanged}
        />
      )}
    </div>
  );
}
