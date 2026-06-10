import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  CheckCircle,
  XCircle,
  Clock,
  UserPlus,
  Eye,
  X,
  Calendar,
  Mail,
  Phone,
  MapPin,
  BookOpen,
  User,
  AlertCircle,
  Users,
  RefreshCcw,
} from "lucide-react";
import {
  getRegistrations,
  approveRegistration,
  rejectRegistration,
  REGISTRATIONS_EVENT,
  type StudentRegistration,
} from "@/lib/registrations-store";
import { assignCurriculumToStudent, fetchAllEnrollments } from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/dashboard/registrar/registrations")({
  component: RegistrarRegistrations,
});

type TabType = "pending" | "approved" | "rejected" | "enrollment";

function RegistrarRegistrations() {
  const [list, setList] = useState<StudentRegistration[]>([]);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<TabType>("pending");
  const [selectedReg, setSelectedReg] = useState<StudentRegistration | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionNote, setRejectionNote] = useState("");
  const [studentEnrollments, setStudentEnrollments] = useState<Record<string, number>>({});
  const [assigningCurriculum, setAssigningCurriculum] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<string | null>(null);

  const refresh = async () => {
    try {
      setList(await getRegistrations());
    } catch {
      setList([]);
    }
  };

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener(REGISTRATIONS_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(REGISTRATIONS_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  useEffect(() => {
    const loadEnrollments = async () => {
      try {
        const enrollments = await fetchAllEnrollments({ status: "enrolled" });
        const counts = enrollments.reduce<Record<string, number>>((acc, enrollment) => {
          acc[enrollment.student_id] = (acc[enrollment.student_id] || 0) + 1;
          return acc;
        }, {});
        setStudentEnrollments(counts);
      } catch {
        setStudentEnrollments({});
      }
    };
    loadEnrollments();
  }, []);

  const handleApprove = async () => {
    if (!selectedReg) return;
    setIsApproving(true);
    try {
      await approveRegistration(selectedReg.id);
      setSelectedReg(null);
      await refresh();
    } catch (error) {
      console.error("Failed to approve:", error);
    } finally {
      setIsApproving(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReg) return;
    setIsRejecting(true);
    try {
      await rejectRegistration(selectedReg.id, rejectionNote || undefined);
      setSelectedReg(null);
      setRejectionNote("");
      await refresh();
    } catch (error) {
      console.error("Failed to reject:", error);
    } finally {
      setIsRejecting(false);
    }
  };

  const handleAssignCurriculum = async (student: StudentRegistration) => {
    setAssigningCurriculum((prev) => ({ ...prev, [student.id]: true }));
    try {
      await assignCurriculumToStudent(student.studentId);
      setMessage(`Curriculum assigned to ${student.firstName} ${student.lastName}.`);
      setTimeout(() => setMessage(null), 3000);
      await new Promise((resolve) => setTimeout(resolve, 500));
      window.dispatchEvent(new Event("storage"));
    } catch (error) {
      setMessage("Failed to assign curriculum. Please try again.");
      setTimeout(() => setMessage(null), 3000);
    } finally {
      setAssigningCurriculum((prev) => ({ ...prev, [student.id]: false }));
    }
  };

  const approvedStudents = useMemo(() => {
    return list.filter((r) => r.status === "approved");
  }, [list]);

  const filtered = list.filter((r) => {
    const q = search.toLowerCase();
    const matchSearch =
      `${r.firstName} ${r.lastName}`.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      (r.program || "").toLowerCase().includes(q);
    const matchStatus = activeTab === "pending" ? r.status === "pending" :
                        activeTab === "approved" ? r.status === "approved" :
                        activeTab === "rejected" ? r.status === "rejected" : true;
    return matchSearch && matchStatus;
  });

  const counts = {
    pending: list.filter((r) => r.status === "pending").length,
    approved: list.filter((r) => r.status === "approved").length,
    rejected: list.filter((r) => r.status === "rejected").length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Registrations & Enrollments</h1>
        <p className="text-sm text-muted-foreground">Review student registration applications and manage curriculum assignments.</p>
      </div>

      {message && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${
          message.includes("Curriculum assigned")
            ? "border-success/20 bg-success/10 text-success-foreground"
            : "border-destructive/20 bg-destructive/10 text-destructive-foreground"
        }`}>
          {message}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Pending", count: counts.pending, color: "text-warning", icon: Clock },
          { label: "Approved", count: counts.approved, color: "text-success", icon: CheckCircle },
          { label: "Rejected", count: counts.rejected, color: "text-destructive", icon: XCircle },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border bg-card p-4 shadow-sm flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-lg bg-muted ${s.color}`}>
              <s.icon className="h-5 w-5" />
            </div>
            <div>
              <p className={`font-heading text-2xl font-bold ${s.color}`}>{s.count}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 border-b border-muted/30">
        {[
          { id: "pending", label: "Pending Applications" },
          { id: "approved", label: "Approved Students" },
          { id: "rejected", label: "Rejected Applications" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id as TabType); setSearch(""); }}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-accent text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or program..."
            className="w-full rounded-lg border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
      </div>

      {/* Approved Students Enrollment Table */}
      {activeTab === "approved" && (
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold text-foreground mb-4">Assign Curriculum to Approved Students</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Program</th>
                  <th className="px-4 py-3">Year Level</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Assigned Subjects</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {approvedStudents
                  .filter((r) => {
                    const q = search.toLowerCase();
                    return !q || `${r.firstName} ${r.lastName}`.toLowerCase().includes(q) ||
                           r.email.toLowerCase().includes(q) || (r.program || "").toLowerCase().includes(q);
                  })
                  .map((student) => {
                    const assignedCount = studentEnrollments[student.id] ?? 0;
                    return (
                      <tr key={student.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium text-foreground">{student.studentId}</td>
                        <td className="px-4 py-3 text-muted-foreground">{student.firstName} {student.lastName}</td>
                        <td className="px-4 py-3 text-muted-foreground">{student.program || "N/A"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{student.yearLevel || "N/A"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{student.semester || "N/A"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{assignedCount > 0 ? `${assignedCount} subjects` : "Not assigned"}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={assigningCurriculum[student.id]}
                            onClick={() => handleAssignCurriculum(student)}
                            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <RefreshCcw className="h-4 w-4" /> {assigningCurriculum[student.id] ? "Assigning..." : assignedCount > 0 ? "Re-assign" : "Assign Curriculum"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                {approvedStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No approved students yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Registration Applications List */}
      {(activeTab === "pending" || activeTab === "rejected") && (
        <div className="space-y-3">
          {filtered.map((r, i) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border bg-card p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex-1 min-w-[240px]">
                  <div className="flex items-center gap-2">
                    <p className="font-heading text-base font-semibold text-foreground">
                      {r.firstName} {r.lastName}
                    </p>
                    <StatusBadge status={r.status} />
                    {r.studentId && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
                        {r.studentId}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.email} · {r.contactNumber}
                  </p>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <Detail label="Program" value={r.program || "N/A"} />
                    <Detail label="Year Level" value={r.yearLevel || "N/A"} />
                    <Detail label="Address" value={r.address || "N/A"} />
                    <Detail
                      label="Submitted"
                      value={new Date(r.submittedAt || "").toLocaleString()}
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedReg(r)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80"
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </button>
                  {r.status === "pending" && (
                    <>
                      <button
                        onClick={() => {
                          setSelectedReg(r);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-success px-3 py-1.5 text-xs font-medium text-success-foreground hover:opacity-90"
                      >
                        <CheckCircle className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => {
                          setSelectedReg(r);
                          setIsRejecting(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-destructive/10 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/20"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
              {r.reviewNote && (
                <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                  <span className="font-medium">Note:</span> {r.reviewNote}
                </p>
              )}
            </motion.div>
          ))}
          {filtered.length === 0 && (
            <div className="rounded-xl border border-dashed bg-card p-10 text-center">
              <UserPlus className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                No registrations found in this view
              </p>
            </div>
          )}
        </div>
      )}

      {/* Application Review Modal */}
      <AnimatePresence>
        {selectedReg && !isRejecting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl rounded-xl border bg-card shadow-lg"
            >
              <div className="flex items-center justify-between border-b p-6">
                <h2 className="font-heading text-xl font-bold">Review Application</h2>
                <button
                  onClick={() => setSelectedReg(null)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="max-h-[70vh] overflow-y-auto p-6 space-y-6">
                {/* Header Info */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-lg">
                        {selectedReg.firstName} {selectedReg.lastName}
                      </h3>
                      <p className="text-sm text-muted-foreground">{selectedReg.email}</p>
                    </div>
                    <StatusBadge status={selectedReg.status} />
                  </div>
                </div>

                <Separator />

                {/* Personal Information */}
                <div className="space-y-3">
                  <h4 className="font-semibold flex items-center gap-2">
                    <User className="h-4 w-4" /> Personal Information
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Detail label="First Name" value={selectedReg.firstName} />
                    <Detail label="Last Name" value={selectedReg.lastName} />
                    <Detail label="Middle Name" value={selectedReg.middleName || "N/A"} />
                    <Detail label="Gender" value={selectedReg.gender || "N/A"} />
                    <Detail label="Date of Birth" value={selectedReg.dob || "N/A"} />
                    <Detail label="Civil Status" value={selectedReg.civilStatus || "N/A"} />
                    <Detail label="Nationality" value={selectedReg.nationality || "N/A"} />
                  </div>
                </div>

                <Separator />

                {/* Contact Information */}
                <div className="space-y-3">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Mail className="h-4 w-4" /> Contact Information
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Detail label="Email" value={selectedReg.email} />
                    <Detail label="Contact Number" value={selectedReg.contactNumber} />
                    <Detail label="Address" value={selectedReg.address} />
                    <Detail label="City" value={selectedReg.city || "N/A"} />
                    <Detail label="Province" value={selectedReg.province || "N/A"} />
                    <Detail label="ZIP Code" value={selectedReg.zip || "N/A"} />
                  </div>
                </div>

                <Separator />

                {/* Guardian Information */}
                <div className="space-y-3">
                  <h4 className="font-semibold">Guardian Information</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Detail label="Guardian Name" value={selectedReg.guardianName || "N/A"} />
                    <Detail
                      label="Relationship"
                      value={selectedReg.guardianRelation || "N/A"}
                    />
                    <Detail
                      label="Contact Number"
                      value={selectedReg.guardianContact || "N/A"}
                    />
                  </div>
                </div>

                <Separator />

                {/* Academic Information */}
                <div className="space-y-3">
                  <h4 className="font-semibold flex items-center gap-2">
                    <BookOpen className="h-4 w-4" /> Academic Information
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Detail label="Program" value={selectedReg.program || "N/A"} />
                    <Detail label="Year Level" value={selectedReg.yearLevel || "N/A"} />
                    <Detail label="Semester" value={selectedReg.semester || "N/A"} />
                    <Detail
                      label="Academic Year"
                      value={selectedReg.academicYear || "N/A"}
                    />
                    <Detail
                      label="Previous School"
                      value={selectedReg.previousSchool || "N/A"}
                    />
                  </div>
                </div>

                {/* Submission Info */}
                <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm">
                  <p>
                    <strong>Submitted:</strong>{" "}
                    {new Date(selectedReg.submittedAt || "").toLocaleString()}
                  </p>
                  {selectedReg.reviewedAt && (
                    <p>
                      <strong>Reviewed:</strong>{" "}
                      {new Date(selectedReg.reviewedAt).toLocaleString()}
                    </p>
                  )}
                  {selectedReg.reviewNote && (
                    <p className="mt-2">
                      <strong>Note:</strong> {selectedReg.reviewNote}
                    </p>
                  )}
                </div>
              </div>

              {/* Modal Actions */}
              {selectedReg.status === "pending" && (
                <div className="flex gap-3 border-t p-6">
                  <button
                    onClick={() => {
                      setSelectedReg(null);
                    }}
                    className="flex-1 rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      setIsRejecting(true);
                    }}
                    className="flex-1 rounded-lg bg-destructive/10 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/20"
                  >
                    Reject
                  </button>
                  <button
                    onClick={handleApprove}
                    disabled={isApproving}
                    className="flex-1 rounded-lg bg-success px-4 py-2 text-sm font-medium text-success-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {isApproving ? "Approving..." : "Approve"}
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Rejection Modal */}
      <AnimatePresence>
        {selectedReg && isRejecting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md rounded-xl border bg-card shadow-lg"
            >
              <div className="border-b p-6">
                <h2 className="font-heading text-xl font-bold">Reject Application</h2>
              </div>

              <div className="p-6 space-y-4">
                <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 flex gap-3">
                  <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                  <p className="text-sm">
                    Are you sure you want to reject this application? The applicant can reapply after
                    reviewing the provided reason.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Reason for Rejection (Optional):</label>
                  <textarea
                    value={rejectionNote}
                    onChange={(e) => setRejectionNote(e.target.value)}
                    placeholder="e.g., Missing required documents, Incomplete information..."
                    className="w-full rounded-lg border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                    rows={4}
                  />
                </div>
              </div>

              <div className="flex gap-3 border-t p-6">
                <button
                  onClick={() => {
                    setIsRejecting(false);
                    setRejectionNote("");
                  }}
                  className="flex-1 rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReject}
                  disabled={isRejecting}
                  className="flex-1 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {isRejecting ? "Rejecting..." : "Confirm Rejection"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-foreground">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: StudentRegistration["status"] }) {
  const cls =
    status === "approved" ? "bg-success/10 text-success" :
    status === "rejected" ? "bg-destructive/10 text-destructive" :
    "bg-warning/10 text-warning";
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${cls}`}>{status}</span>;
}
