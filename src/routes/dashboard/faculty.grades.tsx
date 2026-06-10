import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAssignedSubjects } from "@/lib/subjects-store";
import { useGrades, saveGradeComponentsBatchRecord } from "@/lib/grades-store";
import { fetchAllEnrollments, fetchGradeComponents, type Enrollment, type GradeComponentsResponse, type GradeComponentsSummary } from "@/lib/api";
import { notifyGradePosted } from "@/lib/notification-triggers";

interface EnrolledStudent extends Enrollment {
  studentName?: string;
  studentProgramCode?: string;
  studentYearLevel?: string;
  studentSemester?: string;
}

export const Route = createFileRoute("/dashboard/faculty/grades")({
  component: FacultyGrades,
});

type ComponentType = "activities" | "quizzes" | "exams";

interface GradeComponentItem {
  id?: string;
  label: string;
  score: number | string;
}

interface StudentGradeComponents {
  activities: GradeComponentItem[];
  quizzes: GradeComponentItem[];
  exams: GradeComponentItem[];
  activityAverage: number;
  quizAverage: number;
  examAverage: number;
  finalGrade: number;
}

function defaultStudentComponents(): StudentGradeComponents {
  return {
    activities: [],
    quizzes: [],
    exams: [],
    activityAverage: 0,
    quizAverage: 0,
    examAverage: 0,
    finalGrade: 0,
  };
}

function getGradeLabel(grade: number) {
  if (grade >= 90) return { label: "Excellent", color: "bg-green-100 text-green-700" };
  if (grade >= 85) return { label: "Very Good", color: "bg-blue-100 text-blue-700" };
  if (grade >= 80) return { label: "Good", color: "bg-cyan-100 text-cyan-700" };
  if (grade >= 75) return { label: "Passed", color: "bg-yellow-100 text-yellow-700" };
  if (grade > 0) return { label: "Needs Review", color: "bg-orange-100 text-orange-700" };
  return { label: "Pending", color: "bg-muted/30 text-muted-foreground" };
}

function getInitialSubjectId() {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  return params.get("subjectId") ?? "";
}

function FacultyGrades() {
  const subjects = useAssignedSubjects();
  const grades = useGrades();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(getInitialSubjectId());
  const [enrollments, setEnrollments] = useState<EnrolledStudent[]>([]);
  const [studentComponents, setStudentComponents] = useState<Record<string, StudentGradeComponents>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const selectedSubject = useMemo(
    () => subjects.find((subject) => subject.id === selectedSubjectId),
    [selectedSubjectId, subjects],
  );

  const loadSubjectDetails = useCallback(async () => {
    if (!selectedSubjectId) {
      setEnrollments([]);
      setStudentComponents({});
      return;
    }

    setLoading(true);
    setStatusMessage("");

    try {
      const [studentEnrollments, gradeComponents] = await Promise.all([
        fetchAllEnrollments({ subjectId: selectedSubjectId, status: "enrolled" }),
        fetchGradeComponents(selectedSubjectId),
      ]);

      setEnrollments(studentEnrollments as EnrolledStudent[]);

      const componentsMap: Record<string, StudentGradeComponents> = {};
      if (gradeComponents && "students" in gradeComponents) {
        gradeComponents.students.forEach((record) => {
          componentsMap[record.studentId] = {
            activities: record.activities.map((item) => ({ id: item.id, label: item.label, score: item.score })),
            quizzes: record.quizzes.map((item) => ({ id: item.id, label: item.label, score: item.score })),
            exams: record.exams.map((item) => ({ id: item.id, label: item.label, score: item.score })),
            activityAverage: record.activityAverage,
            quizAverage: record.quizAverage,
            examAverage: record.examAverage,
            finalGrade: record.finalGrade,
          };
        });
      }
      setStudentComponents(componentsMap);
    } catch {
      setEnrollments([]);
      setStudentComponents({});
      setStatusMessage("Unable to load subject roster and grade components.");
    } finally {
      setLoading(false);
    }
  }, [selectedSubjectId]);

  useEffect(() => {
    loadSubjectDetails();
  }, [loadSubjectDetails]);

  const updateComponentValue = (
    studentId: string,
    section: ComponentType,
    index: number,
    field: "label" | "score",
    value: string,
  ) => {
    setStudentComponents((prev) => {
      const current = prev[studentId] ?? defaultStudentComponents();
      const updatedItems = [...current[section]];
      updatedItems[index] = {
        ...updatedItems[index],
        [field]: field === "score" ? (value === "" ? "" : Number(value)) : value,
      };
      return {
        ...prev,
        [studentId]: {
          ...current,
          [section]: updatedItems,
        },
      };
    });
  };

  const addComponentItem = (studentId: string, section: ComponentType) => {
    setStudentComponents((prev) => {
      const current = prev[studentId] ?? defaultStudentComponents();
      const label = section === "activities" ? "Activity" : section === "quizzes" ? "Quiz" : "Exam";
      return {
        ...prev,
        [studentId]: {
          ...current,
          [section]: [...current[section], { label: `${label} 1`, score: "" }],
        },
      };
    });
  };

  const removeComponentItem = (studentId: string, section: ComponentType, index: number) => {
    setStudentComponents((prev) => {
      const current = prev[studentId] ?? defaultStudentComponents();
      const updatedItems = current[section].filter((_, idx) => idx !== index);
      return {
        ...prev,
        [studentId]: {
          ...current,
          [section]: updatedItems,
        },
      };
    });
  };

  const saveStudentGrades = async (studentId: string) => {
    if (!selectedSubjectId) return;
    const current = studentComponents[studentId] ?? defaultStudentComponents();

    const preparePayload = (items: GradeComponentItem[]) =>
      items
        .map((item) => ({ label: item.label.trim(), score: Number(item.score) }))
        .filter((item) => item.label && !Number.isNaN(item.score));

    const payload = {
      studentId,
      subjectId: selectedSubjectId,
      activities: preparePayload(current.activities),
      quizzes: preparePayload(current.quizzes),
      exams: preparePayload(current.exams),
    };

    setSaving((prev) => ({ ...prev, [studentId]: true }));
    setStatusMessage("");

    try {
      const summary = await saveGradeComponentsBatchRecord(payload);
      setStudentComponents((prev) => ({
        ...prev,
        [studentId]: {
          ...current,
          activityAverage: summary.activityAverage,
          quizAverage: summary.quizAverage,
          examAverage: summary.examAverage,
          finalGrade: summary.finalGrade,
        },
      }));
      setStatusMessage("Grades saved successfully and final grade computed.");
      
      // Notify student about the new grade
      await notifyGradePosted(studentId, selectedSubject?.title || "Subject");
    } catch {
      setStatusMessage("Failed to save grades. Please verify the scores and try again.");
    } finally {
      setSaving((prev) => ({ ...prev, [studentId]: false }));
    }
  };

  const assignedSubjectCount = subjects.length;
  const enrolledStudentCount = enrollments.length;
  const recordedGradeCount = grades.filter((grade) => grade.subjectId === selectedSubjectId).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Grade Encoding</h1>
        <p className="text-sm text-muted-foreground">
          Select your assigned subject to view enrolled students, enter activity/quizzes/exams, and compute final grades automatically.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Assigned Subjects</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{assignedSubjectCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Enrolled Students</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{enrolledStudentCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Recorded Grades</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{recordedGradeCount}</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-heading text-sm font-semibold text-card-foreground mb-4">Select Subject</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {subjects.length === 0 ? (
            <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
              No assigned subjects available. Please contact the Registrar to assign your classes.
            </div>
          ) : (
            subjects.map((subject) => (
              <Button
                key={subject.id}
                variant={subject.id === selectedSubjectId ? "default" : "outline"}
                onClick={() => setSelectedSubjectId(subject.id)}
              >
                {subject.code} - {subject.title}
              </Button>
            ))
          )}
        </div>
      </div>

      {selectedSubject ? (
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-heading text-lg font-semibold text-foreground">{selectedSubject.code} — {selectedSubject.title}</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {selectedSubject.program_code ?? "N/A"} · {selectedSubject.year_level ?? "N/A"} · {selectedSubject.semester ?? "N/A"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Schedule: {selectedSubject.schedule}</Badge>
                <Badge variant="secondary">Room: {selectedSubject.room}</Badge>
                <Badge variant="secondary">Units: {selectedSubject.units}</Badge>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/dashboard/faculty/subject-details?subjectId=${encodeURIComponent(selectedSubject.id)}`}>
                    View subject details
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          {statusMessage ? (
            <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">{statusMessage}</div>
          ) : null}

          {loading ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
              Loading enrolled students and grade components...
            </div>
          ) : enrollments.length === 0 ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
              No students are enrolled in this subject yet.
            </div>
          ) : (
            <div className="space-y-4">
              {enrollments.map((enrollment) => {
                const studentId = enrollment.student_id;
                const components = studentComponents[studentId] ?? defaultStudentComponents();
                const gradeStatus = getGradeLabel(components.finalGrade);

                return (
                  <motion.div
                    key={enrollment.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border bg-card p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">{studentId}</p>
                        <p className="font-heading text-lg font-semibold text-foreground">{enrollment.studentName ?? enrollment.student_id}</p>
                        <p className="text-sm text-muted-foreground">
                          {(enrollment.studentProgramCode ?? enrollment.subject.program_code ?? "N/A")} · {enrollment.status}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">Activity Avg: {components.activityAverage.toFixed(1)}</Badge>
                        <Badge variant="secondary">Quiz Avg: {components.quizAverage.toFixed(1)}</Badge>
                        <Badge variant="secondary">Exam Avg: {components.examAverage.toFixed(1)}</Badge>
                        <Badge className={gradeStatus.color}>Final: {components.finalGrade > 0 ? components.finalGrade.toFixed(2) : "—"}</Badge>
                      </div>
                    </div>

                    <details className="mt-4 rounded-xl border border-border bg-muted/50 p-4">
                      <summary className="cursor-pointer font-semibold text-foreground">Edit student grade components</summary>
                      <div className="mt-4 space-y-4">
                        {(["activities", "quizzes", "exams"] as const).map((section) => (
                          <div key={section} className="rounded-xl border bg-white p-4">
                            <div className="mb-3 flex items-center justify-between">
                              <div>
                                <p className="font-semibold text-foreground">
                                  {section === "activities" ? "Activities" : section === "quizzes" ? "Quizzes" : "Exams"}
                                </p>
                                <p className="text-xs text-muted-foreground">Add or edit scores for this component type.</p>
                              </div>
                              <Button size="sm" variant="outline" onClick={() => addComponentItem(studentId, section)}>
                                <Plus className="mr-2 h-3.5 w-3.5" /> Add
                              </Button>
                            </div>

                            <div className="space-y-2">
                              {(components[section] || []).map((item, index) => (
                                <div key={`${section}-${item.id ?? index}`} className="grid gap-2 sm:grid-cols-[1fr,120px,32px]">
                                  <Input
                                    value={item.label}
                                    onChange={(event) => updateComponentValue(studentId, section, index, "label", event.target.value)}
                                    placeholder="Label"
                                  />
                                  <Input
                                    type="number"
                                    value={item.score}
                                    onChange={(event) => updateComponentValue(studentId, section, index, "score", event.target.value)}
                                    placeholder="Score"
                                  />
                                  <Button type="button" variant="ghost" onClick={() => removeComponentItem(studentId, section, index)}>
                                    <ChevronRight className="rotate-90 h-4 w-4" />
                                  </Button>
                                </div>
                              ))}
                              {components[section].length === 0 ? (
                                <div className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                                  No {section} recorded yet.
                                </div>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Button onClick={() => saveStudentGrades(studentId)} disabled={saving[studentId]}>
                        {saving[studentId] ? "Saving..." : "Save Student Grades"}
                      </Button>
                      <span className="text-sm text-muted-foreground">Save component scores to compute the final grade automatically.</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Select a subject to view details, enrolled students, and grade entry controls.
        </div>
      )}
    </div>
  );
}
