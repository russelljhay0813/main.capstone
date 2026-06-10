/**
 * Registration Status Checker
 * Utility functions to verify student registration status
 */
import { getRegistrations, type StudentRegistration } from "@/lib/registrations-store";

export async function checkStudentRegistrationStatus(
  email: string
): Promise<StudentRegistration | null> {
  try {
    const all = await getRegistrations();
    const normalized = email.trim().toLowerCase();
    return all.find((r) => r.email.toLowerCase() === normalized) || null;
  } catch {
    return null;
  }
}

export async function isStudentRegistrationComplete(email: string): Promise<boolean> {
  const registration = await checkStudentRegistrationStatus(email);
  return registration?.status === "approved";
}

export async function getStudentRegistrationStatus(
  email: string
): Promise<"approved" | "pending" | "rejected" | null> {
  const registration = await checkStudentRegistrationStatus(email);
  return (registration?.status as "approved" | "pending" | "rejected" | null) || null;
}
