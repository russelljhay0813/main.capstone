import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { motion } from "framer-motion";
import { Award, GraduationCap, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useSubjects, type Subject } from "@/lib/subjects-store";
import { useStudentGrades } from "@/lib/grades-store";

export const Route = createFileRoute("/dashboard/student/grades")({
  component: StudentGrades,
});

function gradeRemark(g: number): { label: string; tone: string } {
  if (g >= 90) return { label: "Excellent", tone: "bg-success/10 text-success" };
  if (g >= 85) return { label: "Very Good", tone: "bg-accent/10 text-accent" };
  if (g >= 80) return { label: "Good", tone: "bg-primary/10 text-primary" };
  if (g >= 75) return { label: "Passed", tone: "bg-warning/10 text-warning" };
  if (g > 0) return { label: "Needs Review", tone: "bg-destructive/10 text-destructive" };
  return { label: "Pending", tone: "bg-muted/10 text-muted-foreground" };
}

function StudentGrades() {
  const { user } = useAuth();
  const subjects = useSubjects();
  const grades = useStudentGrades(user?.studentId ?? "");

  const rows = useMemo(
    () =>
      grades
        .map((grade) => {
          const subject = subjects.find((s) => s.id === grade.subjectId);
          if (!subject) return null;
          return {
            subject,
            finalGrade: grade.finalGrade ?? grade.grade,
            activityAverage: grade.activityAverage ?? 0,
            quizAverage: grade.quizAverage ?? 0,
            examAverage: grade.examAverage ?? 0,
            remarks: grade.remarks ?? "",
          };
        })
        .filter((row): row is { subject: Subject; finalGrade: number; activityAverage: number; quizAverage: number; examAverage: number; remarks: string } => row !== null),
    [grades, subjects],
  );

  const averageFinalGrade = rows.length > 0 ? rows.reduce((sum, row) => sum + row.finalGrade, 0) / rows.length : 0;
  const averageActivity = rows.length > 0 ? rows.reduce((sum, row) => sum + row.activityAverage, 0) / rows.length : 0;
  const averageQuiz = rows.length > 0 ? rows.reduce((sum, row) => sum + row.quizAverage, 0) / rows.length : 0;
  const averageExam = rows.length > 0 ? rows.reduce((sum, row) => sum + row.examAverage, 0) / rows.length : 0;

  if (!user) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">Grades</h1>
          <p className="text-sm text-muted-foreground">Please sign in to view your grades.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Grades</h1>
        <p className="text-sm text-muted-foreground">
          Academic performance for {user.name} ({user.studentId ?? "student"}).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <GraduationCap className="h-3.5 w-3.5" />
            <p className="text-xs">Subjects</p>
          </div>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{rows.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Activity Average</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{averageActivity > 0 ? averageActivity.toFixed(1) : "—"}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Quiz Average</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{averageQuiz > 0 ? averageQuiz.toFixed(1) : "—"}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Final Grade</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{averageFinalGrade > 0 ? averageFinalGrade.toFixed(2) : "—"}</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-heading text-sm font-semibold text-card-foreground">Grade Records</h2>

        {rows.length === 0 ? (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-lg bg-muted/50 px-4 py-10 text-center">
            <Sparkles className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No grades yet. Grades will appear once your faculty enters them.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Code</th>
                  <th className="px-4 py-2 font-medium">Subject</th>
                  <th className="px-4 py-2 text-center font-medium">Activities</th>
                  <th className="px-4 py-2 text-center font-medium">Quizzes</th>
                  <th className="px-4 py-2 text-center font-medium">Exams</th>
                  <th className="px-4 py-2 text-center font-medium">Final</th>
                  <th className="px-4 py-2 text-right font-medium">Remark</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const remark = gradeRemark(row.finalGrade);
                  return (
                    <motion.tr
                      key={row.subject.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="border-t"
                    >
                      <td className="px-4 py-3 font-heading text-xs font-bold text-foreground">{row.subject.code}</td>
                      <td className="px-4 py-3 text-foreground">{row.subject.title}</td>
                      <td className="px-4 py-3 text-center text-xs text-foreground">{row.activityAverage.toFixed(1)}</td>
                      <td className="px-4 py-3 text-center text-xs text-foreground">{row.quizAverage.toFixed(1)}</td>
                      <td className="px-4 py-3 text-center text-xs text-foreground">{row.examAverage.toFixed(1)}</td>
                      <td className="px-4 py-3 text-center font-heading text-sm font-bold text-accent">{row.finalGrade.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${remark.tone}`}>{remark.label}</span>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
