import { useEffect, useState, useCallback } from "react";
import { assignCurriculumToStudent, createEnrollment, fetchEnrollments, fetchAllEnrollments, fetchSubjects, type Enrollment, type Subject } from "./api";
import { type StudentRegistration, fetchStudents } from "./registrations-store";

export const ENROLLMENTS_EVENT = "bwest:enrollments-changed";

function broadcastEnrollments() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ENROLLMENTS_EVENT));
}

export async function getEnrollments(studentId: string): Promise<Enrollment[]> {
  return fetchEnrollments(studentId);
}

export async function getAllEnrollments(query?: { status?: string; program_code?: string; year_level?: string; semester?: string; studentId?: string }) {
  return fetchAllEnrollments(query);
}

export async function assignProgramEnrollments(student: StudentRegistration) {
  const subjects = await fetchSubjects({
    program_code: student.program_code,
    year_level: student.year_level,
    semester: student.semester,
  });
  const assignments = [] as Enrollment[];
  for (const subject of subjects) {
    const enrollment = await createEnrollment(student.studentId, subject.id, student.semester ?? null, student.academicYear ?? "2024-2025");
    assignments.push(enrollment);
  }
  broadcastEnrollments();
  return assignments;
}

export async function enrollSubject(studentId: string, subjectId: string, semester?: string | null, school_year?: string | null) {
  const enrollment = await createEnrollment(studentId, subjectId, semester, school_year);
  broadcastEnrollments();
  return enrollment;
}

export async function syncStudentCurriculum(studentId: string) {
  const assignments = await assignCurriculumToStudent(studentId);
  broadcastEnrollments();
  return assignments;
}

export function useEnrollments(studentId?: string | null) {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);

  const refresh = useCallback(async () => {
    if (!studentId) {
      setEnrollments([]);
      return;
    }
    try {
      setEnrollments(await getEnrollments(studentId));
    } catch {
      setEnrollments([]);
    }
  }, [studentId]);

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener(ENROLLMENTS_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(ENROLLMENTS_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [refresh]);

  return enrollments;
}
