import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { Calendar, Clock3, Users, ClipboardList } from "lucide-react";
import { motion } from "framer-motion";
import { StatCard } from "@/components/StatCard";
import { Enrollment, fetchAllEnrollments } from "@/lib/api";

export const Route = createFileRoute("/dashboard/admin/enrollment")({
  component: AdminEnrollment,
});

const STATUS_CLASSES: Record<string, string> = {
  Open: "bg-success/10 text-success",
  Closed: "bg-muted/50 text-muted-foreground",
};

interface EnrollmentWindow {
  id: string;
  title: string;
  year: string;
  semester: string;
  status: "Open" | "Closed";
  applications: number;
  processed: number;
  programs: string;
  start: string;
  end: string;
}

function mapEnrollmentPeriods(enrollments: Enrollment[]): EnrollmentWindow[] {
  const groups = new Map<string, { year: string; semester: string; enrollments: Enrollment[]; programs: Set<string> }>();

  enrollments.forEach((entry) => {
    const year = entry.school_year || "Unknown";
    const semester = entry.semester || "Unknown";
    const key = `${year}|${semester}`;
    const group = groups.get(key) || { year, semester, enrollments: [], programs: new Set<string>() };
    group.enrollments.push(entry);
    if (entry.subject?.program_code) {
      group.programs.add(entry.subject.program_code);
    }
    groups.set(key, group);
  });

  return Array.from(groups.values()).map((group, index) => {
    const applications = group.enrollments.length;
    const processed = group.enrollments.filter((entry) => entry.status === "enrolled" || entry.status === "approved").length;
    return {
      id: `${group.year}-${group.semester}-${index}`,
      title: `${group.semester} Enrollment`,
      year: group.year,
      semester: group.semester,
      status: applications > 0 ? "Open" : "Closed",
      applications,
      processed,
      programs: Array.from(group.programs).sort().join(", ") || "Unknown",
      start: "TBD",
      end: "TBD",
    };
  });
}

function AdminEnrollment() {
  const { user } = useAuth();
  const [periods, setPeriods] = useState<EnrollmentWindow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    fetchAllEnrollments()
      .then(mapEnrollmentPeriods)
      .then(setPeriods)
      .catch(() => setPeriods([]));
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

  const filteredPeriods = useMemo(
    () =>
      periods.filter((period) => {
        const searchText = `${period.title} ${period.year} ${period.semester} ${period.programs}`.toLowerCase();
        const searchMatch = searchText.includes(search.toLowerCase());
        const statusMatch = statusFilter === "All" || period.status === statusFilter;
        return searchMatch && statusMatch;
      }),
    [periods, search, statusFilter],
  );

  const openPeriod = periods.find((period) => period.status === "Open");
  const activePrograms = new Set(periods.flatMap((period) => period.programs.split(", ").filter(Boolean))).size;
  const pendingCount = periods.reduce((total, period) => total + Math.max(period.applications - period.processed, 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Enrollment Scheduling</h1>
        <p className="text-sm text-muted-foreground">Manage enrollment windows and review actual student enrollments.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Active Enrollment Window</h2>
          <div className="mt-4 space-y-3 text-sm text-muted-foreground">
            <div className="rounded-lg bg-muted/50 px-4 py-3">Window: {openPeriod?.title ?? "None"}</div>
            <div className="rounded-lg bg-muted/50 px-4 py-3">Academic Year: {openPeriod?.year ?? "N/A"}</div>
            <div className="rounded-lg bg-muted/50 px-4 py-3">Semester: {openPeriod?.semester ?? "N/A"}</div>
            <div className="rounded-lg bg-muted/50 px-4 py-3">Status: {openPeriod?.status ?? "Closed"}</div>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Monitor Enrollment Progress</h2>
          <div className="mt-4 space-y-3 text-sm text-muted-foreground">
            <div className="rounded-lg bg-muted/50 px-4 py-3">Total windows: {periods.length}</div>
            <div className="rounded-lg bg-muted/50 px-4 py-3">Pending applications: {pendingCount}</div>
            <div className="rounded-lg bg-muted/50 px-4 py-3">Programs represented: {activePrograms}</div>
            <div className="rounded-lg bg-muted/50 px-4 py-3">Last refreshed: {new Date().toLocaleDateString()}</div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: "Current Window", value: openPeriod?.title ?? "None", icon: Calendar, subtitle: openPeriod ? `${openPeriod.start} — ${openPeriod.end}` : "No active window" },
          { title: "Pending Applications", value: pendingCount, icon: ClipboardList, subtitle: "Based on enrollment statuses" },
          { title: "Active Programs", value: activePrograms, icon: Users, subtitle: "Programs included" },
          { title: "Processing Time", value: "N/A", icon: Clock3, subtitle: "Not tracked in current dataset" },
        ].map((stat, index) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.08 }}>
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Enrollment windows</h2>
            <p className="text-sm text-muted-foreground">Track open and closed enrollment periods from real enrollment data.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Open", "Closed"].map((filter) => (
              <button key={filter} onClick={() => setStatusFilter(filter)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${statusFilter === filter ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            title="Search enrollment windows"
            placeholder="Search enrollment windows..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-60 flex-1 rounded-lg border bg-background px-4 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <Button size="sm" variant="outline" onClick={() => setStatusFilter("All")}>Reset filters</Button>
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase tracking-[0.08em]">
              <tr>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Academic Year</th>
                <th className="px-4 py-3">Semester</th>
                <th className="px-4 py-3">Applications</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Programs</th>
              </tr>
            </thead>
            <tbody>
              {filteredPeriods.map((period) => (
                <tr key={period.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{period.title}</td>
                  <td className="px-4 py-3 text-muted-foreground">{period.year}</td>
                  <td className="px-4 py-3 text-muted-foreground">{period.semester}</td>
                  <td className="px-4 py-3 text-foreground">{period.applications}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_CLASSES[period.status]}`}>
                      {period.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{period.programs}</td>
                </tr>
              ))}
              {filteredPeriods.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No enrollment windows match the current filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
