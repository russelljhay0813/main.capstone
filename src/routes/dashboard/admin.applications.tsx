import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { fetchStudents, updateStudent, type StudentRegistration } from "@/lib/api";
import { Users, Search, ClipboardList, CheckCircle2, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { StatCard } from "@/components/StatCard";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard/admin/applications")({
  component: AdminApplications,
});

type ApplicationRow = {
  id: string;
  studentId: string;
  applicant: string;
  program: string;
  submittedAt: string;
  status: string;
  reviewer: string;
};

const STATUS_CLASSES: Record<string, string> = {
  Pending: "bg-accent/10 text-accent",
  Approved: "bg-success/10 text-success",
  Rejected: "bg-destructive/10 text-destructive",
  Returned: "bg-warning/10 text-warning",
};

function AdminApplications() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const loadApplications = async () => {
    try {
      const students = await fetchStudents();
      setApplications(students.map((student: StudentRegistration) => ({
        id: student.id,
        studentId: student.studentId,
        applicant: `${student.firstName} ${student.lastName}`,
        program: student.program_code || student.educationLevel,
        submittedAt: student.submittedAt ? new Date(student.submittedAt).toLocaleDateString() : "",
        status: student.status ? `${student.status.charAt(0).toUpperCase()}${student.status.slice(1)}` : "Pending",
        reviewer: student.reviewedAt ? "Admissions Officer" : "Unassigned",
      })));
    } catch (error) {
      setApplications([]);
      toast.error(error instanceof Error ? error.message : "Unable to load applications");
    }
  };

  useEffect(() => {
    if (user?.role === "admin") {
      loadApplications();
    }
  }, [user?.role]);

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

  const filteredApplications = useMemo(
    () =>
      applications.filter((application) => {
        const query = `${application.applicant} ${application.program} ${application.id}`.toLowerCase();
        const searchMatch = query.includes(search.toLowerCase());
        const statusMatch = statusFilter === "All" || application.status === statusFilter;
        return searchMatch && statusMatch;
      }),
    [applications, search, statusFilter],
  );

  const totals = {
    received: applications.length,
    pending: applications.filter((app) => app.status === "Pending").length,
    approved: applications.filter((app) => app.status === "Approved").length,
    rejected: applications.filter((app) => app.status === "Rejected").length,
    returned: applications.filter((app) => app.status === "Returned").length,
  };

  const updateStatus = async (id: string, status: string) => {
    const application = applications.find((item) => item.id === id);
    if (!application) return;
    try {
      await updateStudent(application.studentId, {
        status: status.toLowerCase(),
        reviewedAt: status === "Pending" ? undefined : new Date().toISOString(),
      });
      await loadApplications();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update application");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Student Applications</h1>
        <p className="text-sm text-muted-foreground">Review incoming student applications and finalize admission decisions.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: "Total Received", value: totals.received, icon: Users },
          { title: "Pending Review", value: totals.pending, icon: ClipboardList, subtitle: "Need action" },
          { title: "Approved", value: totals.approved, icon: CheckCircle2, subtitle: "Admitted" },
          { title: "Returned for Revision", value: totals.returned, icon: XCircle, subtitle: "Needs resubmission" },
        ].map((stat, index) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.08 }}>
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Application queue</h2>
            <p className="text-sm text-muted-foreground">Filter and manage the latest submissions.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Pending", "Approved", "Rejected", "Returned"].map((status) => (
              <button key={status} onClick={() => setStatusFilter(status)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${statusFilter === status ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-55">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by applicant, program, or application ID"
              className="w-full rounded-lg border bg-background py-2 pl-9 pr-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <Button size="sm" variant="outline" onClick={() => {
            setStatusFilter("All");
            setSearch("");
          }}>
            Reset filters
          </Button>
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase tracking-[0.08em]">
              <tr>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Program</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Reviewer</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredApplications.map((application) => (
                <tr key={application.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{application.applicant}</td>
                  <td className="px-4 py-3 text-muted-foreground">{application.program}</td>
                  <td className="px-4 py-3 text-muted-foreground">{application.submittedAt}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_CLASSES[application.status]}`}>
                      {application.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{application.reviewer}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => updateStatus(application.id, "Approved")}>Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => updateStatus(application.id, "Rejected")}>Reject</Button>
                      <Button size="sm" variant="outline" onClick={() => updateStatus(application.id, "Returned")}>Return</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredApplications.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No applications match the current filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
