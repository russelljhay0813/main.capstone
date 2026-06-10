import { useEffect, useState, useCallback } from "react";
import {
  fetchStudents,
  createStudent,
  updateStudent,
  loginStudent,
  type StudentRegistration as ApiStudentRegistration,
  type StudentRegistrationPayload,
} from "./api";

export { fetchStudents };

export type RegistrationStatus = "pending" | "approved" | "rejected";

export interface StudentRegistration extends ApiStudentRegistration {}

export const REGISTRATIONS_EVENT = "bwest:registrations-changed";

function broadcastUpdate() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(REGISTRATIONS_EVENT));
}

export async function getRegistrations(): Promise<StudentRegistration[]> {
  return fetchStudents();
}

export async function getPending(): Promise<StudentRegistration[]> {
  return fetchStudents("pending");
}

export async function getApprovedStudents(): Promise<StudentRegistration[]> {
  return fetchStudents("approved");
}

export async function findApprovedByEmail(email: string, password: string): Promise<StudentRegistration | null> {
  try {
    const student = await loginStudent(email, password);
    return student.status === "approved" ? student : null;
  } catch {
    return null;
  }
}

export async function emailExists(email: string): Promise<boolean> {
  const all = await getRegistrations();
  const normalized = email.trim().toLowerCase();
  return all.some((r) => r.email.toLowerCase() === normalized);
}

export async function submitRegistration(
  data: StudentRegistrationPayload,
): Promise<StudentRegistration> {
  const created = await createStudent(data);
  broadcastUpdate();
  return created;
}

export async function updateStudentRegistration(
  studentId: string,
  patch: Partial<StudentRegistrationPayload & { status?: string; reviewedAt?: string; reviewNote?: string }>,
): Promise<StudentRegistration> {
  const updated = await updateStudent(studentId, patch);
  broadcastUpdate();
  return updated;
}

export async function approveRegistration(id: string, note?: string) {
  const all = await getRegistrations();
  const reg = all.find((r) => r.id === id);
  if (!reg) return;
  await updateStudent(reg.studentId, {
    status: "approved",
    reviewedAt: new Date().toISOString(),
    reviewNote: note,
  });
  broadcastUpdate();
}

export async function rejectRegistration(id: string, note?: string) {
  const all = await getRegistrations();
  const reg = all.find((r) => r.id === id);
  if (!reg) return;
  await updateStudent(reg.studentId, {
    status: "rejected",
    reviewedAt: new Date().toISOString(),
    reviewNote: note,
  });
  broadcastUpdate();
}

export function useRegistrations() {
  const [registrations, setRegistrations] = useState<StudentRegistration[]>([]);

  const refresh = useCallback(async () => {
    try {
      setRegistrations(await getRegistrations());
    } catch {
      setRegistrations([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener(REGISTRATIONS_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(REGISTRATIONS_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [refresh]);

  return registrations;
}
