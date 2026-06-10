import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { motion } from "framer-motion";
import { fetchAllEnrollments, fetchGrades, fetchStudents, type Enrollment, type GradeEntry, type StudentRegistration } from "@/lib/api";

export const Route = createFileRoute("/dashboard/registrar/records")({
  component: RegistrarRecords,
});

function RegistrarRecords() {
  const [search, setSearch] = useState("");
  const [students, setStudents] = useState<StudentRegistration[]>([]);
  const [grades, setGrades] = useState<GradeEntry[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);

  useEffect(() => {
    Promise.all([fetchStudents(), fetchGrades(), fetchAllEnrollments()])
      .then(([studentsData, gradesData, enrollmentData]) => {
        setStudents(studentsData);
        setGrades(gradesData);
        setEnrollments(enrollmentData);
      })
      .catch(() => {
        setStudents([]);
        setGrades([]);
        setEnrollments([]);
      });
  }, []);

  const records = useMemo(
    () =>
      students.map((student) => {
        const studentGrades = grades.filter((grade) => grade.studentId === student.id);
        const gpa =
          studentGrades.length > 0
            ? (studentGrades.reduce((sum, grade) => sum + Number(grade.grade || 0), 0) / studentGrades.length).toFixed(2)
            : "N/A";
        const units = enrollments
          .filter((enrollment) => enrollment.student_id === student.id)
          .reduce((sum, enrollment) => sum + Number(enrollment.subject?.units || 0), 0);

        return {
          id: student.studentId,
          name: `${student.firstName} ${student.lastName}`,
          program: student.program_code || student.educationLevel,
          yearLevel: student.year_level || "",
          gpa,
          units,
          status: student.status || "",
        };
      }),
    [enrollments, grades, students],
  );

  const filtered = records.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()) || r.id.includes(search)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Student Records</h1>
        <p className="text-sm text-muted-foreground">View and manage student academic records</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or student ID..."
          className="w-full rounded-lg border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent" />
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Student ID</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Name</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Program</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Year</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">GPA</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Units</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
          </tr></thead>
          <tbody>
            {filtered.map((r, i) => (
              <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
                className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.id}</td>
                <td className="px-4 py-3 font-medium text-foreground">{r.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.program}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.yearLevel}</td>
                <td className="px-4 py-3 font-medium text-foreground">{r.gpa}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.units}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.status === "Regular" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{r.status}</span>
                </td>
              </motion.tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No records found</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
