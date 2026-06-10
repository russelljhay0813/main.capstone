import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchAllEnrollments, fetchGradeComponents, type Enrollment, type GradeComponentsResponse, type GradeComponentsSummary } from "@/lib/api";
import { useAssignedSubjects } from "@/lib/subjects-store";

export const Route = createFileRoute("/dashboard/faculty/subject-details")({
  component: FacultySubjectDetails,
});

function getSubjectIdFromSearch() {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("subjectId") ?? "";
}

function FacultySubjectDetails() {
  const subjects = useAssignedSubjects();
  const [subjectId, setSubjectId] = useState(getSubjectIdFromSearch());
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [gradeSummary, setGradeSummary] = useState<GradeComponentsSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedSubject = useMemo(
    () => subjects.find((subject) => subject.id === subjectId),
    [subjectId, subjects],
  );

  useEffect(() => {
    if (!subjectId) {
      setEnrollments([]);
      setGradeSummary([]);
      return;
    }

    const loadData = async () => {
      setLoading(true);
      setError("");

      try {
        const [studentEnrollments, gradeComponents] = await Promise.all([
          fetchAllEnrollments({ subjectId, status: "enrolled" }),
          fetchGradeComponents(subjectId),
        ]);

        setEnrollments(studentEnrollments);
        setGradeSummary(gradeComponents.students ?? []);
      } catch (err) {
        setError("Unable to load subject details. Please try again later.");
        setEnrollments([]);
        setGradeSummary([]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [subjectId]);

  useEffect(() => {
    const handlePopstate = () => {
      setSubjectId(getSubjectIdFromSearch());
    };
    window.addEventListener("popstate", handlePopstate);
    return () => window.removeEventListener("popstate", handlePopstate);
  }, []);

  const averageFinalGrade = gradeSummary.length
    ? gradeSummary.reduce((sum, item) => sum + item.finalGrade, 0) / gradeSummary.length
    : 0;
  const averageActivity = gradeSummary.length
    ? gradeSummary.reduce((sum, item) => sum + item.activityAverage, 0) / gradeSummary.length
    : 0;
  const averageQuiz = gradeSummary.length
    ? gradeSummary.reduce((sum, item) => sum + item.quizAverage, 0) / gradeSummary.length
    : 0;
  const averageExam = gradeSummary.length
    ? gradeSummary.reduce((sum, item) => sum + item.examAverage, 0) / gradeSummary.length
    : 0;

  const passingCount = gradeSummary.filter((item) => item.finalGrade >= 75).length;
  const failingCount = gradeSummary.filter((item) => item.finalGrade > 0 && item.finalGrade < 75).length;

  const validSubjects = subjects;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">Subject Details</h1>
          <p className="text-sm text-muted-foreground">
            View the current subject roster, component averages, and grade distribution for your assigned subject.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/dashboard/faculty/grades">Back to grading</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Assigned Subjects</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{validSubjects.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Enrolled Students</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{enrollments.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Average Final Grade</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{averageFinalGrade > 0 ? averageFinalGrade.toFixed(2) : "—"}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Pass / Fail</p>
          <p className="mt-1 space-x-2 text-sm font-semibold text-foreground">
            <span>{passingCount} passed</span>
            <span className="text-destructive">{failingCount} failed</span>
          </p>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-lg font-semibold text-foreground">Subject</h2>
            <p className="text-sm text-muted-foreground">Choose a subject to load its details.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {validSubjects.map((subject) => (
              <Button
                key={subject.id}
                variant={subject.id === subjectId ? "default" : "outline"}
                onClick={() => {
                  window.history.pushState({}, "", `/dashboard/faculty/subject-details?subjectId=${encodeURIComponent(subject.id)}`);
                  setSubjectId(subject.id);
                }}
              >
                {subject.code}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {!subjectId ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Select a subject above to load details for that class.
        </div>
      ) : !selectedSubject ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-destructive">
          Subject not found or not assigned to you.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{selectedSubject.code}</p>
                <h2 className="font-heading text-xl font-semibold text-foreground">{selectedSubject.title}</h2>
                <p className="text-sm text-muted-foreground">
                  {selectedSubject.program_code ?? "N/A"} · {selectedSubject.year_level ?? "N/A"} · {selectedSubject.semester ?? "N/A"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Schedule: {selectedSubject.schedule}</Badge>
                <Badge variant="secondary">Room: {selectedSubject.room}</Badge>
                <Badge variant="secondary">Units: {selectedSubject.units}</Badge>
              </div>
            </div>
          </div>

          {error ? (
            <div className="rounded-xl border border-destructive bg-destructive/10 p-4 text-sm text-destructive">{error}</div>
          ) : loading ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
              Loading subject details…
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border bg-white p-4 shadow-sm">
                  <p className="text-xs text-muted-foreground">Activity Average</p>
                  <p className="mt-2 font-heading text-2xl font-bold text-foreground">{averageActivity > 0 ? averageActivity.toFixed(1) : "—"}</p>
                </div>
                <div className="rounded-xl border bg-white p-4 shadow-sm">
                  <p className="text-xs text-muted-foreground">Quiz Average</p>
                  <p className="mt-2 font-heading text-2xl font-bold text-foreground">{averageQuiz > 0 ? averageQuiz.toFixed(1) : "—"}</p>
                </div>
                <div className="rounded-xl border bg-white p-4 shadow-sm">
                  <p className="text-xs text-muted-foreground">Exam Average</p>
                  <p className="mt-2 font-heading text-2xl font-bold text-foreground">{averageExam > 0 ? averageExam.toFixed(1) : "—"}</p>
                </div>
                <div className="rounded-xl border bg-white p-4 shadow-sm">
                  <p className="text-xs text-muted-foreground">Final Grade Average</p>
                  <p className="mt-2 font-heading text-2xl font-bold text-foreground">{averageFinalGrade > 0 ? averageFinalGrade.toFixed(2) : "—"}</p>
                </div>
              </div>

              <div className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex items-center gap-2 text-muted-foreground mb-4">
                  <Users className="h-4 w-4" />
                  <p className="text-xs uppercase tracking-[0.16em]">Student roster</p>
                </div>

                {enrollments.length === 0 ? (
                  <div className="rounded-xl bg-muted/50 p-6 text-center text-sm text-muted-foreground">
                    No enrolled students found for this subject.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {enrollments.map((enrollment) => {
                      const summary = gradeSummary.find((item) => item.studentId === enrollment.student_id);
                      return (
                        <div key={enrollment.id} className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-[1fr,auto,auto,auto]">
                          <div>
                            <p className="text-sm font-semibold text-foreground">{enrollment.studentName ?? enrollment.student_id}</p>
                            <p className="text-xs text-muted-foreground">{enrollment.subject.title}</p>
                          </div>
                          <div className="text-right text-sm text-foreground">
                            <p className="text-xs text-muted-foreground">Final</p>
                            <p>{summary ? summary.finalGrade.toFixed(2) : "—"}</p>
                          </div>
                          <div className="text-right text-sm text-foreground">
                            <p className="text-xs text-muted-foreground">Activity</p>
                            <p>{summary ? summary.activityAverage.toFixed(1) : "—"}</p>
                          </div>
                          <div className="text-right text-sm text-foreground">
                            <p className="text-xs text-muted-foreground">Exam</p>
                            <p>{summary ? summary.examAverage.toFixed(1) : "—"}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}
