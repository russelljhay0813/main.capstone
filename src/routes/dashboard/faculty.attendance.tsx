import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { UserCheck, CheckCircle2, XCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAssignedSubjects } from "@/lib/subjects-store";
import { getApprovedStudents, type StudentRegistration } from "@/lib/registrations-store";
import { getAttendance, saveAttendanceRecord } from "@/lib/attendance-store";

export const Route = createFileRoute("/dashboard/faculty/attendance")({
  component: FacultyAttendance,
});

type AttendanceStatus = "present" | "absent" | "late" | "unmarked";

interface StudentWithAttendance extends StudentRegistration {
  status: AttendanceStatus;
}

function FacultyAttendance() {
  const subjects = useAssignedSubjects();
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [students, setStudents] = useState<StudentWithAttendance[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceStatus>>({});

  const loadStudents = useCallback(async () => {
    try {
      const approved = await getApprovedStudents();
      setStudents(
        approved.map((student) => ({
          ...student,
          status: "unmarked" as AttendanceStatus,
        })),
      );
    } catch {
      setStudents([]);
    }
  }, []);

  const loadAttendance = useCallback(async () => {
    if (!selectedSubject) {
      setAttendanceMap({});
      return;
    }

    try {
      const records = await getAttendance(selectedSubject, today);
      const map = records.reduce((acc, record) => {
        acc[record.studentId] = record.status as AttendanceStatus;
        return acc;
      }, {} as Record<string, AttendanceStatus>);
      setAttendanceMap(map);
    } catch {
      setAttendanceMap({});
    }
  }, [selectedSubject, today]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const markStudent = useCallback(
    async (studentId: string, status: "present" | "absent" | "late") => {
      if (!selectedSubject) return;
      try {
        await saveAttendanceRecord(studentId, selectedSubject, today, status);
        setAttendanceMap((prev) => ({ ...prev, [studentId]: status }));
      } catch {
        // ignore errors for now
      }
    },
    [selectedSubject, today],
  );

  const studentList = useMemo(
    () =>
      students.map((student) => ({
        ...student,
        status: attendanceMap[student.studentId] ?? "unmarked",
      })),
    [attendanceMap, students],
  );

  const counts = useMemo(() => {
    const p = studentList.filter((s) => s.status === "present").length;
    const a = studentList.filter((s) => s.status === "absent").length;
    const l = studentList.filter((s) => s.status === "late").length;
    return { present: p, absent: a, late: l, total: studentList.length };
  }, [studentList]);

  const selected = subjects.find((s) => s.id === selectedSubject);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Attendance</h1>
        <p className="text-sm text-muted-foreground">
          Mark student attendance for today — {new Date().toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {subjects.length === 0 ? (
          <p className="text-sm text-muted-foreground">No assigned subjects yet. Please contact the Registrar to assign your classes.</p>
        ) : (
          subjects.map((s) => (
            <Button
              key={s.id}
              variant={selectedSubject === s.id ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedSubject(s.id)}
            >
              {s.code}
            </Button>
          ))
        )}
      </div>

      {selected && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-accent" />
              <h2 className="font-heading text-sm font-semibold text-card-foreground">
                {selected.code} — {selected.title}
              </h2>
            </div>

            <div className="mb-4 flex gap-4 text-xs">
              <span className="flex items-center gap-1 text-green-600">
                <CheckCircle2 className="h-3 w-3" /> Present: {counts.present}
              </span>
              <span className="flex items-center gap-1 text-red-500">
                <XCircle className="h-3 w-3" /> Absent: {counts.absent}
              </span>
              <span className="flex items-center gap-1 text-yellow-500">
                <Clock className="h-3 w-3" /> Late: {counts.late}
              </span>
              <span className="text-muted-foreground">Total: {counts.total}</span>
            </div>

            <div className="space-y-2">
              {studentList.map((student) => (
                <div
                  key={student.studentId}
                  className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/20 text-xs font-bold text-accent">
                      {student.firstName.split(" ").map((n) => n[0]).join("")}
                    </div>
                    <span className="text-sm font-medium text-foreground">
                      {student.firstName} {student.lastName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant={student.status === "present" ? "default" : "outline"}
                      className={student.status === "present" ? "bg-green-600 hover:bg-green-700 text-white" : ""}
                      onClick={() => markStudent(student.studentId, "present")}
                    >
                      <CheckCircle2 className="mr-1 h-3 w-3" /> Present
                    </Button>
                    <Button
                      size="sm"
                      variant={student.status === "late" ? "default" : "outline"}
                      className={student.status === "late" ? "bg-yellow-500 hover:bg-yellow-600 text-white" : ""}
                      onClick={() => markStudent(student.studentId, "late")}
                    >
                      <Clock className="mr-1 h-3 w-3" /> Late
                    </Button>
                    <Button
                      size="sm"
                      variant={student.status === "absent" ? "default" : "outline"}
                      className={student.status === "absent" ? "bg-red-500 hover:bg-red-600 text-white" : ""}
                      onClick={() => markStudent(student.studentId, "absent")}
                    >
                      <XCircle className="mr-1 h-3 w-3" /> Absent
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
