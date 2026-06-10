import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { StatCard } from "@/components/StatCard";
import { useAuth } from "@/lib/auth-context";
import { Users, GraduationCap, DollarSign, ShieldCheck, Database, ClipboardList, Calendar, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/dashboard/admin/")({
  component: AdminDashboard,
});

interface Stats {
  totalStudents: number;
  totalFaculty: number;
  totalRegistrar: number;
  totalFinance: number;
  pendingApplications: number;
  approvedApplications: number;
  enrolledStudents: number;
  activeUsers: number;
  programEnrollments: Array<{ program: string; count: number }>;
}

function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch("/api/stats/summary");
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error("Error fetching statistics:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (!user || user.role !== "admin") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">Access denied</h1>
          <p className="text-sm text-muted-foreground">This section is restricted to administrators.</p>
        </div>
      </div>
    );
  }

  const statCards = stats ? [
    { title: "Total Students", value: String(stats.totalStudents), icon: Users, subtitle: "Active and enrolled" },
    { title: "Total Faculty", value: String(stats.totalFaculty), icon: GraduationCap, subtitle: "Teaching staff" },
    { title: "Total Registrar Staff", value: String(stats.totalRegistrar), icon: ShieldCheck, subtitle: "Admissions and records" },
    { title: "Total Finance Staff", value: String(stats.totalFinance), icon: DollarSign, subtitle: "Billing and collections" },
    { title: "Pending Applications", value: String(stats.pendingApplications), icon: Users, trend: { value: "Under review", positive: true } },
    { title: "Approved Applications", value: String(stats.approvedApplications), icon: CheckCircle2, subtitle: "Admissions completed" },
    { title: "Enrolled Students", value: String(stats.enrolledStudents), icon: ClipboardList, subtitle: "Current semester" },
    { title: "Active Users", value: String(stats.activeUsers), icon: Users, subtitle: "Students + staff" },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">System overview and analytics</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Admin Workboard</h2>
            <p className="text-sm text-muted-foreground">Fast access to the most important administration workflows.</p>
          </div>
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Priority actions</div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { title: "Manage Users", description: "Roles, accounts, permissions", url: "/dashboard/admin/users", icon: Users },
            { title: "Review Applications", description: "Admissions and approvals", url: "/dashboard/admin/applications", icon: ClipboardList },
            { title: "Manage Enrollment", description: "Open windows and schedules", url: "/dashboard/admin/enrollment", icon: Calendar },
            { title: "System Settings", description: "Platform configuration", url: "/dashboard/admin/settings", icon: Database },
          ].map((item) => (
            <Link key={item.title} to={item.url} className="rounded-2xl border border-muted/60 bg-muted/40 p-4 transition hover:border-accent hover:bg-muted/70">
              <div className="flex items-center gap-3 text-accent">
                <item.icon className="h-5 w-5" />
                <span className="text-sm font-semibold text-foreground">{item.title}</span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{item.description}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Enrollment Trends</h2>
          <div className="mt-4 space-y-3">
          {stats && stats.programEnrollments.length > 0 ? (
            stats.programEnrollments.map((p) => (
              <div key={p.program} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <span className="text-sm font-medium text-foreground">{p.program || "Other"}</span>
                <span className="text-sm font-medium text-foreground">{p.count}</span>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No enrollment data available</p>
          )}
        </div>
      </div>
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-heading text-sm font-semibold text-card-foreground">Recent System Activity</h2>
        <div className="mt-4 space-y-3">
          {[
            { action: "New enrollment batch processed", time: "2 min ago", type: "info" },
            { action: "Financial clearance issued (42 students)", time: "15 min ago", type: "success" },
            { action: "Grade submission deadline reminder sent", time: "1 hr ago", type: "warning" },
            { action: "System backup completed", time: "3 hrs ago", type: "info" },
            { action: "User access audit completed", time: "5 hrs ago", type: "success" },
          ].map((a, i) => (
            <div key={i} className="flex items-start gap-3 rounded-lg bg-muted/50 px-4 py-3">
              <div className={`mt-1 h-2 w-2 rounded-full ${a.type === "success" ? "bg-success" : a.type === "warning" ? "bg-warning" : "bg-accent"}`} />
              <div className="flex-1">
                <span className="text-sm text-foreground">{a.action}</span>
                <span className="block text-[10px] text-muted-foreground">{a.time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
  );
}
