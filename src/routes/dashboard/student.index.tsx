import { createFileRoute } from "@tanstack/react-router";
import { StatCard } from "@/components/StatCard";
import { BookOpen, DollarSign, Calendar, CheckCircle, Clock, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { fetchStudentDashboard, StudentDashboardData } from "@/lib/api";
import { useEffect, useMemo, useState } from "react";
import { RegistrationStatusGuard, RegistrationStatusCard } from "@/components/RegistrationStatusGuard";

export const Route = createFileRoute("/dashboard/student/")({
  component: StudentDashboardWrapper,
});

function StudentDashboardWrapper() {
  return (
    <RegistrationStatusGuard>
      <StudentDashboard />
    </RegistrationStatusGuard>
  );
}

function StudentDashboard() {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await fetchStudentDashboard();
        setDashboardData(data);
      } catch (err) {
        console.error("Failed to load student dashboard:", err);
        setError(err instanceof Error ? err.message : "Failed to load dashboard");
        setDashboardData(null);
      } finally {
        setLoading(false);
      }
    };

    if (user?.id) {
      loadDashboard();
    }
  }, [user?.id]);

  const subjects = dashboardData?.enrolledSubjects ?? [];
  const balance = dashboardData?.account?.balance ?? 0;
  const totalUnits = useMemo(() => subjects.reduce((s, sub) => s + sub.units, 0), [subjects]);
  const totalAssessment = useMemo(() => dashboardData?.account?.assessed ?? 0, [dashboardData]);
  const totalPaid = useMemo(() => dashboardData?.account?.paid ?? 0, [dashboardData]);

  const todaySchedule = useMemo(() => {
    const days = ["SU", "M", "T", "W", "TH", "F", "SA"];
    const jsDay = new Date().getDay();
    const todayToken = days[jsDay];

    return subjects.filter((s) => {
      const sched = s.schedule.toUpperCase();
      if (todayToken === "TH") return sched.includes("TH");
      if (todayToken === "T") return sched.includes("T") && !sched.replace(/TH/g, "").includes("T") ? false : sched.replace(/TH/g, "").includes("T");
      if (todayToken === "M") return sched.includes("M") && !sched.includes("MW") ? sched.includes("M") : sched.includes("M");
      return sched.includes(todayToken);
    });
  }, [subjects]);

  if (error) {
    return (
      <div className="space-y-6">
        <div className="rounded-lg bg-destructive/10 p-4 text-destructive">
          <p className="font-medium">Error loading dashboard</p>
          <p className="text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded mb-2 w-1/3"></div>
          <div className="h-4 bg-muted rounded w-1/4"></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-muted rounded animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Student Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Academic year {dashboardData?.student.academicYear || "2025–2026"}, {dashboardData?.student.semester || "2nd Semester"}
        </p>
      </div>

      {/* Registration Status Card */}
      <RegistrationStatusCard />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: "Subjects Enrolled",
            value: subjects.length,
            subtitle: `${totalUnits} total units`,
            icon: BookOpen,
          },
          {
            title: "Balance",
            value: `₱${balance.toLocaleString()}`,
            subtitle: balance <= 0 ? "Fully paid" : "Remaining balance",
            icon: DollarSign,
          },
          {
            title: "Units Enrolled",
            value: totalUnits,
            subtitle: `${subjects.length} subjects`,
            icon: Calendar,
          },
          {
            title: "Clearance",
            value: balance <= 0 ? "Cleared" : "Pending",
            subtitle: balance <= 0 ? "All requirements met" : "Settle balance first",
            icon: CheckCircle,
          },
        ].map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="h-4 w-4 text-accent" />
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Today's Schedule</h2>
        </div>
        {todaySchedule.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">No classes scheduled today.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {todaySchedule.map((s) => (
              <div key={s.id} className="flex flex-col justify-between gap-2 rounded-lg bg-muted/50 px-4 py-3 border border-border/50 hover:bg-muted/80 transition-colors">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-heading text-sm font-bold text-foreground">{s.code}</span>
                    <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent">
                      {s.units} units
                    </span>
                  </div>
                  <span className="text-sm text-foreground block truncate" title={s.title}>{s.title}</span>
                  <div className="mt-2 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Clock className="h-3 w-3" />
                      {s.schedule}
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <MapPin className="h-3 w-3" />
                      {s.room}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-4 w-4 text-accent" />
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Financial Summary</h2>
          </div>
          <div className="space-y-3">
            {[
              { label: "Total Assessment", amount: `₱${totalAssessment.toLocaleString()}`, status: "info" },
              { label: "Total Paid", amount: `₱${totalPaid.toLocaleString()}`, status: "info" },
              { label: "Remaining Balance", amount: `₱${Math.max(0, balance).toLocaleString()}`, status: balance <= 0 ? "Paid" : "Pending" },
            ].map((f) => (
              <div key={f.label} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <span className="text-sm font-medium text-foreground">{f.label}</span>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-foreground">{f.amount}</span>
                  {f.status !== "info" && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${f.status === "Paid" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
                      {f.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="h-4 w-4 text-accent" />
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Quick Academic Info</h2>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span className="text-sm font-medium text-foreground">Program</span>
              <span className="text-sm text-muted-foreground">{dashboardData?.student.program || "N/A"}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span className="text-sm font-medium text-foreground">Year Level</span>
              <span className="text-sm text-muted-foreground">{dashboardData?.student.yearLevel || "N/A"}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span className="text-sm font-medium text-foreground">Semester</span>
              <span className="text-sm text-muted-foreground">{dashboardData?.student.semester || "N/A"}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span className="text-sm font-medium text-foreground">Academic Year</span>
              <span className="text-sm text-muted-foreground">{dashboardData?.student.academicYear || "2025–2026"}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="h-4 w-4 text-accent" />
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Enrolled Subjects with Grades</h2>
        </div>
        {subjects.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No subjects assigned yet. Your subjects will appear here once your registration is approved by the registrar.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="pb-2 pr-4">Code</th>
                  <th className="pb-2 pr-4">Subject</th>
                  <th className="pb-2 pr-4">Units</th>
                  <th className="pb-2 pr-4">Schedule</th>
                  <th className="pb-2 pr-4">Instructor</th>
                  <th className="pb-2">Grade</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((s) => (
                  <tr key={s.id} className="border-b border-muted/50 last:border-0">
                    <td className="py-3 pr-4 font-heading font-bold text-foreground">{s.code}</td>
                    <td className="py-3 pr-4 text-foreground">{s.title}</td>
                    <td className="py-3 pr-4 text-foreground">{s.units}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{s.schedule}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{s.facultyName || "TBA"}</td>
                    <td className="py-3 text-muted-foreground">
                      {s.final_grade ? (
                        <span className="rounded-full bg-accent/10 px-2 py-1 text-xs font-semibold text-accent">
                          {s.final_grade.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">No grade yet</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
