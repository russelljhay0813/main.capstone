import { useEffect, useState, useCallback, useMemo } from "react";
import { fetchSubjects, fetchAssignedSubjects, createSubject, updateSubjectApi, deleteSubjectApi } from "./api";
import { useAuth } from "./auth-context";

export interface Subject {
  id: string;
  code: string;
  title: string;
  units: number;
  schedule: string;
  room: string;
  instructor: string;
  facultyId?: string;
  facultyName?: string;
  program?: string | null;
  program_code?: string | null;
  yearLevel?: string | null;
  year_level?: string | null;
  semester?: string | null;
  academic_year?: string | null;
  addedAt: number;
}

const EVENT = "bwest:subjects-changed";

function broadcastUpdate() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT));
}

export async function addSubject(subject: Omit<Subject, "id" | "addedAt">): Promise<Subject> {
  const created = await createSubject(subject);
  broadcastUpdate();
  return created;
}

export async function removeSubject(id: string) {
  await deleteSubjectApi(id);
  broadcastUpdate();
}

export async function updateSubject(
  id: string,
  patch: Partial<Omit<Subject, "id" | "addedAt">>,
) {
  await updateSubjectApi(id, patch);
  broadcastUpdate();
}

export function useSubjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchSubjects();
      setSubjects(data);
    } catch {
      setSubjects([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onChange = () => {
      refresh();
    };
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [refresh]);

  return subjects;
}

export function useAssignedSubjects() {
  const { user } = useAuth();
  const [assignedSubjects, setAssignedSubjects] = useState<Subject[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadSubjects = async () => {
      if (!user || user.role !== "faculty") {
        setAssignedSubjects([]);
        return;
      }
      try {
        const data = await fetchAssignedSubjects(user.id);
        if (mounted) setAssignedSubjects(data);
      } catch {
        if (mounted) setAssignedSubjects([]);
      }
    };

    loadSubjects();
    const onChange = () => {
      loadSubjects();
    };
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      mounted = false;
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [user]);

  return assignedSubjects;
}
