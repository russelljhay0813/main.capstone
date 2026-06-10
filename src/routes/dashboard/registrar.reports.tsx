import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Download, FileText, FilePlus, Users } from "lucide-react";
import { jsPDF } from "jspdf";
import { fetchStudents, type StudentRegistration } from "@/lib/registrations-store";
import { getAllEnrollments } from "@/lib/enrollments-store";
import { fetchSubjects, type Subject } from "@/lib/api";
import { type Enrollment } from "@/lib/api";

export const Route = createFileRoute("/dashboard/registrar/reports")({
  component: RegistrarReports,
});

function exportCsv(rows: string[][], header: string[], filename: string) {
  const csv = [header.join(","), ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function exportPdf(title: string, rows: string[][], header: string[]) {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  doc.setFontSize(14);
  doc.text(title, 40, 40);
  doc.setFontSize(10);
  let y = 70;
  doc.text(header.join(" | "), 40, y);
  y += 18;
  rows.slice(0, 20).forEach((row) => {
    doc.text(row.join(" | "), 40, y);
    y += 14;
  });
  doc.save(`${title.replace(/\s+/g, "-").toLowerCase()}.pdf`);
}

function RegistrarReports() {
  const [students, setStudents] = useState<StudentRegistration[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [search, setSearch] = useState("");

  const refresh = async () => {
    try {
      setStudents(await fetchStudents());
      setEnrollments(await getAllEnrollments());
      setSubjects(await fetchSubjects());
    } catch {
      setStudents([]);
      setEnrollments([]);
      setSubjects([]);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const filteredEnrollments = useMemo(
    () => enrollments.filter((enrollment) => {
      const q = search.toLowerCase();
      return (
        enrollment.studentName.toLowerCase().includes(q) ||
        enrollment.studentId.toLowerCase().includes(q) ||
        enrollment.subject.title.toLowerCase().includes(q) ||
        enrollment.subject.code.toLowerCase().includes(q)
      );
    }),
    [enrollments, search],
  );

  const subjectCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    enrollments.forEach((enrollment) => {
      const key = `${enrollment.subject.code} | ${enrollment.subject.title}`;
      counts[key] = (counts[key] ?? 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [enrollments]);

  const handleExportEnrollmentReport = () => {
    const rows = filteredEnrollments.map((enrollment) => [
      enrollment.studentId,
      enrollment.studentName,
      enrollment.subject.code,
      enrollment.subject.title,
      enrollment.academicYear ?? "-",
      enrollment.semester ?? "-",
      enrollment.status,
      new Date(enrollment.enrolledAt).toLocaleDateString(),
    ]);
    exportCsv(rows, ["Student ID", "Student", "Subject", "Title", "Academic Year", "Semester", "Status", "Enrolled At"], "enrollment-report.csv");
  };

  const handleExportStudentRecord = (student: StudentRegistration) => {
    const history = enrollments.filter((enrollment) => enrollment.studentId === student.studentId);
    const rows = history.map((enrollment) => [
      enrollment.subject.code,
      enrollment.subject.title,
      enrollment.academicYear ?? "-",
      enrollment.semester ?? "-",
      enrollment.status,
    ]);
    exportCsv(rows, ["Subject", "Title", "Academic Year", "Semester", "Status"], `${student.studentId}-academic-record.csv`);
  };

  const handleExportClassList = (subject: Subject) => {
    const rows = enrollments
      .filter((enrollment) => enrollment.subjectId === subject.id)
      .map((enrollment) => [
        enrollment.studentId,
        enrollment.studentName,
        enrollment.status,
      ]);
    exportCsv(rows, ["Student ID", "Student", "Status"], `${subject.code}-class-list.csv`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Registrar Reports</h1>
        <p className="text-sm text-muted-foreground">Generate enrollment, class list, and academic record reports.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">Students</p>
          <p className="mt-2 text-2xl font-semibold text-foreground">{students.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">Enrollments</p>
          <p className="mt-2 text-2xl font-semibold text-foreground">{enrollments.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">Subject Offerings</p>
          <p className="mt-2 text-2xl font-semibold text-foreground">{subjects.length}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-foreground">Enrollment Report</h2>
              <p className="text-sm text-muted-foreground">Export all current enrollments.</p>
            </div>
            <button onClick={handleExportEnrollmentReport} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>
          <div className="mt-4">
            <div className="relative">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter enrollments..." className="input w-full pr-10" />
              <Download className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <div className="mt-4 space-y-3">
              {filteredEnrollments.slice(0, 6).map((enrollment) => (
                <motion.div key={enrollment.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border bg-muted/50 px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{enrollment.studentName} · {enrollment.subject.code}</p>
                  <p className="text-xs text-muted-foreground">{enrollment.subject.title} · {enrollment.academicYear ?? "-"} · {enrollment.semester ?? "-"}</p>
                </motion.div>
              ))}
              {filteredEnrollments.length === 0 && <p className="text-sm text-muted-foreground">No enrollments match the search.</p>}
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold text-foreground">Class Lists</h2>
          <p className="text-sm text-muted-foreground">Export rosters for active class offerings.</p>
          <div className="mt-4 grid gap-3">
            {subjects.slice(0, 6).map((subject) => (
              <div key={subject.id} className="flex items-center justify-between rounded-xl border bg-background px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{subject.code}</p>
                  <p className="text-xs text-muted-foreground">{subject.title}</p>
                </div>
                <button onClick={() => handleExportClassList(subject)} className="inline-flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:opacity-90">
                  <Download className="h-3.5 w-3.5" /> Export
                </button>
              </div>
            ))}
            {subjects.length === 0 && <p className="text-sm text-muted-foreground">No subject offerings available.</p>}
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-semibold text-foreground">Student Academic Records</h2>
        <p className="text-sm text-muted-foreground">Generate individual academic record exports.</p>
        <div className="mt-4 grid gap-3">
          {students.slice(0, 6).map((student) => (
            <motion.div key={student.studentId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between rounded-xl border bg-muted/50 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-foreground">{student.studentId}</p>
                <p className="text-xs text-muted-foreground">{student.firstName} {student.lastName}</p>
              </div>
              <button onClick={() => handleExportStudentRecord(student)} className="inline-flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:opacity-90">
                <FileText className="h-3.5 w-3.5" /> Export
              </button>
            </motion.div>
          ))}
          {students.length === 0 && <p className="text-sm text-muted-foreground">No students available for export.</p>}
        </div>
      </div>
    </div>
  );
}
