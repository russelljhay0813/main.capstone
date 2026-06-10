import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { StatCard } from "@/components/StatCard";
import {
  fetchDashboardSummary,
  fetchStudents,
  type DashboardSummary,
  type StudentRegistration,
} from "@/lib/api";
import { ClipboardList, FileText, GraduationCap, UserCheck } from "lucide-react";
import { motion } from "framer-motion";

export const Route = createFileRoute("/dashboard/registrar/")({
  component: RegistrarDashboard,
});

function RegistrarDashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [pendingApplications, setPendingApplications] = useState<StudentRegistration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [summaryResult, pendingStudents] = await Promise.all([
          fetchDashboardSummary().catch(() => null),
          fetchStudents("pending").catch(() => []),
        ]);
        setSummary(summaryResult);
        setPendingApplications(pendingStudents);
      } catch (error) {
        console.error("Failed to load registrar dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const stats = summary ? [
    {
      title: "Enrolled Students",
      value: String(summary.enrolledStudents),
      icon: ClipboardList,
      trend: { value: "Enrollment open", positive: true },
    },
    {
      title: "Pending Applications",
      value: String(summary.pendingApplications),
      icon: FileText,
      subtitle: "Waiting for registrar review",
    },
    {
      title: "Approved Students",
      value: String(summary.totalStudents),
      icon: GraduationCap,
      subtitle: "Active admissions",
    },
    {
      title: "Active Users",
      value: String(summary.activeUsers),
      icon: UserCheck,
      subtitle: "Students + staff",
    },
  ] : [];

  const recentRequests = pendingApplications.slice(0, 4);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Registrar Dashboard</h1>
        <p className="text-sm text-muted-foreground">Student records and enrollment management</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(stats.length > 0 ? stats : [
          { title: "Enrolled Students", value: "—", icon: ClipboardList, trend: { value: "Loading...", positive: true } },
          { title: "Pending Applications", value: "—", icon: FileText, subtitle: "Loading..." },
          { title: "Approved Students", value: "—", icon: GraduationCap, subtitle: "Loading..." },
          { title: "Active Users", value: "—", icon: UserCheck, subtitle: "Loading..." },
        ]).map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Recent Pending Applications</h2>
            <p className="text-sm text-muted-foreground">Applicants awaiting approval</p>
          </div>
          {loading && <span className="text-xs text-muted-foreground">Loading...</span>}
        </div>

        <div className="mt-4 space-y-3">
          {recentRequests.length > 0 ? (
            recentRequests.map((student) => (
              <div key={student.studentId} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <div>
                  <span className="text-sm font-medium text-foreground">{student.firstName} {student.lastName}</span>
                  <span className="ml-2 text-xs text-muted-foreground">ID: {student.studentId}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-medium text-accent">{student.program_code} • {student.year_level}</span>
                  <span className="block text-[10px] text-muted-foreground">Submitted: {new Date(student.submittedAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No pending applications found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
