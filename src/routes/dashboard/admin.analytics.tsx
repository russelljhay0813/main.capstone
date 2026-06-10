import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { BarChart3, TrendingUp, Users, BookOpen } from "lucide-react";
import { motion } from "framer-motion";
import { StatCard } from "@/components/StatCard";
import { useEffect, useMemo, useState } from "react";
import { fetchDashboardSummary, type DashboardSummary } from "@/lib/api";

export const Route = createFileRoute("/dashboard/admin/analytics")({
  component: AdminAnalytics,
});

function AdminAnalytics() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    if (user?.role !== "admin") return;
    fetchDashboardSummary()
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [user?.role]);

  const programStats = summary?.programEnrollments ?? [];
  const maxStudents = useMemo(
    () => Math.max(1, ...programStats.map((item) => item.count)),
    [programStats],
  );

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Reports</h1>
        <p className="text-sm text-muted-foreground">Institutional performance and operational metrics</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: "Total Enrollment", value: summary?.enrolledStudents ?? 0, icon: Users },
          { title: "Approved Students", value: summary?.approvedApplications ?? 0, icon: TrendingUp },
          { title: "Programs With Enrollment", value: programStats.length, icon: BookOpen },
          { title: "Faculty", value: summary?.totalFaculty ?? 0, icon: BarChart3 },
        ].map((s, i) => (
          <motion.div key={s.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <StatCard {...s} />
          </motion.div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Enrollment by Program</h2>
          <div className="mt-6 flex items-end gap-4 h-48">
            {programStats.map((d) => (
              <div key={d.program} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-xs font-medium text-foreground">{d.count}</span>
                <motion.div
                  className="w-full rounded-t-lg bg-accent"
                  initial={{ height: 0 }}
                  animate={{ height: `${(d.count / maxStudents) * 100}%` }}
                  transition={{ duration: 0.6, delay: 0.2 }}
                />
                <span className="text-xs text-muted-foreground">{d.program || "Unassigned"}</span>
              </div>
            ))}
            {programStats.length === 0 && (
              <div className="flex h-full flex-1 items-center justify-center text-sm text-muted-foreground">
                No enrollment records found.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Program Enrollment Share</h2>
          <div className="mt-4 space-y-3">
            {programStats.map((p) => (
              <div key={p.program} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground">{p.program || "Unassigned"}</span>
                  <span className="text-xs font-bold text-accent">{p.count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted">
                  <motion.div className="h-2 rounded-full bg-accent" initial={{ width: 0 }}
                    animate={{ width: `${(p.count / maxStudents) * 100}%` }} transition={{ duration: 0.8 }} />
                </div>
              </div>
            ))}
            {programStats.length === 0 && (
              <p className="text-sm text-muted-foreground">No enrollment records found.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
