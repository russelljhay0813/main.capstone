import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { BookOpen, Sparkles, CheckCircle2, ClipboardList, AlertTriangle } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { fetchStudent, fetchSubjects } from "@/lib/api";
import { enrollSubject, useEnrollments } from "@/lib/enrollments-store";
import { useEffect, useMemo, useState } from "react";

export const Route = createFileRoute("/dashboard/student/enrollment")({
  component: StudentEnrollment,
});

function StudentEnrollment() {
  const { user } = useAuth();
  const [student, setStudent] = useState<any>(null);
  const [availableSubjects, setAvailableSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const enrollments = useEnrollments(user?.studentId ?? null);

  const selectedStudentId = user?.studentId ?? null;

  useEffect(() => {
    async function load() {
      if (!selectedStudentId) {
        setStudent(null);
        setAvailableSubjects([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const studentData = await fetchStudent(selectedStudentId);
        setStudent(studentData);
        const subjects = await fetchSubjects({
          program_code: studentData.program_code,
          year_level: studentData.year_level,
          semester: studentData.semester,
        });
        setAvailableSubjects(subjects);
      } catch (err: any) {
        setError(err?.message ?? "Unable to load enrollment data.");
        setAvailableSubjects([]);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [selectedStudentId]);

  const enrolledSubjects = useMemo(
    () => enrollments.map((enrollment) => enrollment.subject).filter(Boolean),
    [enrollments],
  );

  const totalUnits = useMemo(
    () => enrolledSubjects.reduce((sum, subject) => sum + (subject?.units ?? 0), 0),
    [enrolledSubjects],
  );

  const pendingApplication = student?.status === "pending";
  const rejectedApplication = student?.status === "rejected";
  const approvedForEnrollment = student?.status === "approved";

  const canEnroll = approvedForEnrollment && !loading;

  const handleEnroll = async (subjectId: string) => {
    if (!selectedStudentId || !student) return;
    setError(null);
    try {
      await enrollSubject(selectedStudentId, subjectId, student.academicYear, student.semester);
    } catch (err: any) {
      setError(err?.message ?? "Unable to enroll in subject.");
    }
  };

  const availableFiltered = useMemo(() => {
    return availableSubjects.filter((subject) => !enrollments.some((enrollment) => enrollment.subjectId === subject.id));
  }, [availableSubjects, enrollments]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Enrollment</h1>
        <p className="text-sm text-muted-foreground">
          Review subjects for your program and enroll for the current academic year.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Application Status</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">
            {student?.status ? student.status : "Unknown"}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Subjects Enrolled</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{enrolledSubjects.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Total Units</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{totalUnits}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Enrollment Access</p>
          <p className="mt-1 font-heading text-2xl font-bold text-success">
            {approvedForEnrollment ? "Enabled" : "Locked"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-accent" />
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Available Subjects</h2>
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">Loading subjects...</p>
          ) : !approvedForEnrollment ? (
            <div className="rounded-xl border border-muted/70 bg-muted/50 p-5 text-sm text-muted-foreground">
              {pendingApplication && "Your application is pending. Enrollment will open after approval."}
              {rejectedApplication && "Your application was rejected. Please contact the registrar."}
              {!student && "No student account found for enrollment."}
            </div>
          ) : availableFiltered.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-muted/50 p-5 text-sm text-muted-foreground">
              <Sparkles className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
              <p className="text-center">No additional subjects available for your current program and semester.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {availableFiltered.map((subject) => (
                <motion.div
                  key={subject.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-lg border bg-muted/40 px-4 py-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{subject.code} · {subject.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{subject.schedule} · {subject.room} · Instructor: {subject.instructor}</p>
                    </div>
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">{subject.units} units</span>
                      <button
                        type="button"
                        onClick={() => void handleEnroll(subject.id)}
                        disabled={!canEnroll}
                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Enroll
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-accent" />
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Enrolled Subjects</h2>
          </div>
          {enrolledSubjects.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-muted/50 p-5 text-sm text-muted-foreground">
              <AlertTriangle className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
              <p className="text-center">You have not enrolled in any subjects for this term yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {enrolledSubjects.map((subject) => (
                <motion.div
                  key={subject.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-lg border bg-muted/50 px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-heading text-sm font-semibold text-foreground">{subject.code} · {subject.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{subject.schedule} · {subject.room}</p>
                    </div>
                    <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">Enrolled</span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
