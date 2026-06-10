import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, Eye, Edit3, Users, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addSubject, removeSubject, updateSubject, useSubjects } from "@/lib/subjects-store";
import { fetchFaculty, fetchPrograms, assignFacultyToSubject, fetchAllEnrollments } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { type Subject } from "@/lib/subjects-store";
import { notifyScheduleChange } from "@/lib/notification-triggers";

export const Route = createFileRoute("/dashboard/registrar/subjects")({
  component: RegistrarSubjects,
});

const DEFAULT_PROGRAMS = [
  { code: "BSAIS", name: "BSAIS" },
  { code: "BSTM", name: "BSTM" },
  { code: "BSPA", name: "BSPA" },
  { code: "BSENT", name: "BS Entrepreneurship" },
  { code: "BSTLE", name: "BSTLE" },
] as const;

const YEAR_LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year"] as const;
const SEMESTER_OPTIONS = ["1st Semester", "2nd Semester", "Summer"] as const;
const ACADEMIC_YEARS = ["2025-2026", "2026-2027", "2027-2028"] as const;

type SubjectFormState = {
  code: string;
  title: string;
  units: number;
  schedule: string;
  room: string;
  facultyId: string;
  programCode: string;
  yearLevel: string;
  semester: string;
  academicYear: string;
};

interface FacultyOption {
  id: string;
  name: string;
  email?: string;
  department?: string | null;
}

interface ProgramOption {
  code: string;
  name: string;
}

const PROGRAM_CODE_MAP: Record<string, string> = {
  BSAIS: "BSAIS",
  BSTM: "BSTM",
  BSPA: "BSPA",
  "BS Entrepreneurship": "BSENT",
  BSTLE: "BSTLE",
};

const PROGRAM_OPTIONS = DEFAULT_PROGRAMS.map((program) => program.code);

function normalizeProgram(rawProgram?: string | null) {
  const program = String(rawProgram ?? "").trim();
  if (!program) return "Unknown";
  
  // If it's already a code we recognize
  if (PROGRAM_OPTIONS.includes(program as any)) return program;
  
  const upper = program.toUpperCase();
  if (upper.includes("BSAIS") || upper.includes("ACCOUNTING INFORMATION")) return "BSAIS";
  if (upper.includes("BSTM") || upper.includes("TOURISM")) return "BSTM";
  if (upper.includes("BSPA") || upper.includes("PUBLIC ADMINISTRATION")) return "BSPA";
  if (upper.includes("BSENT") || upper.includes("ENTREPRENEUR")) return "BSENT";
  if (upper.includes("BSTLE") || upper.includes("TECHNOLOGY AND LIVELIHOOD")) return "BSTLE";
  
  return program;
}

function normalizeYearLabel(rawYear?: string | null) {
  const year = String(rawYear ?? "").trim();
  if (year === "1") return "1st Year";
  if (year === "2") return "2nd Year";
  if (year === "3") return "3rd Year";
  if (year === "4") return "4th Year";
  return year || "Unknown";
}

function normalizeSemesterLabel(rawSemester?: string | null) {
  const semester = String(rawSemester ?? "").trim();
  const lower = semester.toLowerCase();
  if (lower === "1" || lower === "1st semester" || lower === "first semester") return "1st Semester";
  if (lower === "2" || lower === "2nd semester" || lower === "second semester") return "2nd Semester";
  if (lower === "summer") return "Summer";
  return semester || "Unknown";
}

function getInstructorLabel(instructor?: string | null) {
  const normalized = String(instructor ?? "").trim();
  if (!normalized || normalized.toLowerCase() === "tba" || normalized.toLowerCase().includes("faculty") || normalized.toLowerCase().includes("unassigned")) {
    return "Unassigned";
  }
  return normalized;
}

function RegistrarSubjects() {
  const { user } = useAuth();
  const subjects = useSubjects();
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [subjectForm, setSubjectForm] = useState<SubjectFormState>({
    code: "",
    title: "",
    units: 3,
    schedule: "",
    room: "",
    facultyId: "",
    programCode: DEFAULT_PROGRAMS[0].code,
    yearLevel: YEAR_LEVELS[0],
    semester: SEMESTER_OPTIONS[0],
    academicYear: ACADEMIC_YEARS[0],
  });
  const [filterProgram, setFilterProgram] = useState<string>("all");
  const [filterYearLevel, setFilterYearLevel] = useState<string>("all");
  const [filterSemester, setFilterSemester] = useState<string>("all");
  const [filterAcademicYear, setFilterAcademicYear] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [programOptions, setProgramOptions] = useState<ProgramOption[]>(DEFAULT_PROGRAMS.map((program) => ({ code: program.code, name: program.name })));
  const [facultyOptions, setFacultyOptions] = useState<FacultyOption[]>([]);
  const [facultySearch, setFacultySearch] = useState<string>("");
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof SubjectFormState, string>>>({});
  const [touchedFields, setTouchedFields] = useState<Partial<Record<keyof SubjectFormState, boolean>>>({});
  const [isSubmitAttempted, setIsSubmitAttempted] = useState(false);
  const [reassignSubject, setReassignSubject] = useState<Subject | null>(null);
  const [reassignFacultyId, setReassignFacultyId] = useState<string>("");
  const [viewSubject, setViewSubject] = useState<Subject | null>(null);
  const [editSubject, setEditSubject] = useState<Subject | null>(null);
  const [editForm, setEditForm] = useState<SubjectFormState | null>(null);
  const [isSavingReassignment, setIsSavingReassignment] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const programs = await fetchPrograms();
        if (programs && programs.length > 0) {
          setProgramOptions(programs.map((program) => ({ code: program.code, name: program.name })));
          setSubjectForm((prev) => ({ ...prev, programCode: programs[0].code }));
        }
      } catch (error) {
        console.error("Unable to load program options", error);
      }

      try {
        let faculty = await fetchFaculty("active");
        if (!faculty || faculty.length === 0) {
          faculty = await fetchFaculty();
        }
        if (faculty && faculty.length > 0) {
          setFacultyOptions(
            faculty.map((item) => ({ id: item.id, name: item.name, email: item.email, department: item.department })),
          );
        }
      } catch (error) {
        console.error("Unable to load faculty options", error);
      }
    };

    loadOptions();
  }, []);

  const filteredSubjects = useMemo(() => {
    return subjects
      .filter((subject) => {
        const programCode = String(subject.program_code ?? subject.program ?? "");
        const programLabel = normalizeProgram(programCode);
        const year = normalizeYearLabel(subject.year_level ?? subject.yearLevel);
        const semester = normalizeSemesterLabel(subject.semester);
        const academicYear = String((subject as Subject & { academic_year?: string | null }).academic_year ?? subject.academicYear ?? "").trim();
        const query = searchQuery.trim().toLowerCase();

        const matchesProgram = filterProgram === "all" || programCode === filterProgram;
        const matchesYear = filterYearLevel === "all" || year === filterYearLevel;
        const matchesSemester = filterSemester === "all" || semester === filterSemester;
        const matchesAcademicYear = filterAcademicYear === "all" || academicYear === filterAcademicYear;
        const matchesSearch = !query || [subject.code, subject.title, programLabel, year, semester].some((field) => field?.toLowerCase().includes(query));

        return matchesProgram && matchesYear && matchesSemester && matchesAcademicYear && matchesSearch;
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [subjects, filterProgram, filterYearLevel, filterSemester, filterAcademicYear, searchQuery]);

  const subjectGroups = useMemo(() => {
    const programs = programOptions.map((program) => ({
      programCode: program.code,
      programName: program.name,
      years: YEAR_LEVELS.map((yearLevel) => ({
        yearLevel,
        semesters: SEMESTER_OPTIONS.map((semester) => ({
          semester,
          subjects: [] as Subject[],
        })),
      })),
    }));

    filteredSubjects.forEach((subject) => {
      const pCode = subject.program_code ?? subject.program;
      const programCode = normalizeProgram(pCode);
      const year = normalizeYearLabel(subject.year_level ?? subject.yearLevel);
      const semester = normalizeSemesterLabel(subject.semester);
      
      const programGroup = programs.find((entry) => entry.programCode === programCode);
      if (!programGroup) return;
      
      const yearGroup = programGroup.years.find((entry) => entry.yearLevel === year);
      if (!yearGroup) return;
      
      const semesterGroup = yearGroup.semesters.find((entry) => entry.semester === semester);
      if (!semesterGroup) return;
      
      semesterGroup.subjects.push(subject);
    });

    return programs
      .map((programGroup) => ({
        ...programGroup,
        program: programGroup.programName,
        years: programGroup.years
          .map((yearGroup) => ({
            ...yearGroup,
            semesters: yearGroup.semesters.filter((semesterGroup) => semesterGroup.subjects.length > 0),
          }))
          .filter((yearGroup) => yearGroup.semesters.length > 0),
      }))
      .filter((programGroup) => programGroup.years.length > 0);
  }, [filteredSubjects, programOptions]);

  const summaryData = useMemo(() => {
    const assignedFacultyCount = subjects.filter((subject) => Boolean(subject.facultyId)).length;
    return {
      programCount: programOptions.length,
      totalSubjects: subjects.length,
      subjectOfferings: filteredSubjects.length,
      assignedFaculty: assignedFacultyCount,
    };
  }, [subjects, filteredSubjects, programOptions.length]);

  const showMessage = (msg: string, type: "success" | "error" = "success") => {
    setMessage(msg);
    setMessageType(type);
    setTimeout(() => setMessage(null), 3000);
  };

  const validateSubjectForm = (form: SubjectFormState) => {
    const errors: Partial<Record<keyof SubjectFormState, string>> = {};
    if (!form.code.trim()) {
      errors.code = "Subject Code is required.";
    }
    if (!form.title.trim()) {
      errors.title = "Subject Name is required.";
    }
    if (!form.programCode.trim()) {
      errors.programCode = "Program is required.";
    }
    if (!form.yearLevel.trim()) {
      errors.yearLevel = "Year Level is required.";
    }
    if (!form.semester.trim()) {
      errors.semester = "Semester is required.";
    }
    if (!form.academicYear.trim()) {
      errors.academicYear = "Academic Year is required.";
    }
    if (!form.units || form.units < 1) {
      errors.units = "Units must be at least 1.";
    }
    if (!form.facultyId.trim()) {
      errors.facultyId = "Assigned Faculty is required.";
    }
    return errors;
  };

  const validateField = (field: keyof SubjectFormState, value: string | number) => {
    switch (field) {
      case "code":
        return value.toString().trim() ? "" : "Subject Code is required.";
      case "title":
        return value.toString().trim() ? "" : "Subject Name is required.";
      case "programCode":
        return value.toString().trim() ? "" : "Program is required.";
      case "yearLevel":
        return value.toString().trim() ? "" : "Year Level is required.";
      case "semester":
        return value.toString().trim() ? "" : "Semester is required.";
      case "academicYear":
        return value.toString().trim() ? "" : "Academic Year is required.";
      case "units":
        return Number(value) >= 1 ? "" : "Units must be at least 1.";
      case "facultyId":
        return value.toString().trim() ? "" : "Assigned Faculty is required.";
      default:
        return "";
    }
  };

  const handleFieldBlur = (field: keyof SubjectFormState) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    const fieldError = validateField(field, subjectForm[field]);
    setFormErrors((prev) => {
      const next = { ...prev };
      if (fieldError) {
        next[field] = fieldError;
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const shouldShowFieldError = (field: keyof SubjectFormState) => {
    return Boolean(formErrors[field] && (isSubmitAttempted || touchedFields[field]));
  };

  const clearFieldError = (field: keyof SubjectFormState, value: string | number) => {
    const fieldError = validateField(field, value);
    setFormErrors((prev) => {
      const next = { ...prev };
      if (!fieldError) {
        delete next[field];
      } else {
        next[field] = fieldError;
      }
      return next;
    });
  };

  const notifySubjectChange = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("bwest:subjects-changed"));
    }
  };

  const openReassignModal = (subject: Subject) => {
    setReassignSubject(subject);
    setReassignFacultyId(subject.facultyId ?? "");
  };

  const closeReassignModal = () => {
    setReassignSubject(null);
    setReassignFacultyId("");
    setIsSavingReassignment(false);
  };

  const handleSaveReassignment = async () => {
    if (!reassignSubject) return;
    if (!reassignFacultyId) {
      showMessage("Please select a new faculty member.", "error");
      return;
    }

    setIsSavingReassignment(true);
    try {
      await assignFacultyToSubject(reassignSubject.id, reassignFacultyId);
      notifySubjectChange();
      showMessage("Faculty assignment updated successfully.", "success");
      closeReassignModal();
    } catch (error) {
      showMessage("Unable to update faculty assignment. Please try again.", "error");
      setIsSavingReassignment(false);
    }
  };

  const openViewModal = (subject: Subject) => {
    setViewSubject(subject);
  };

  const closeViewModal = () => {
    setViewSubject(null);
  };

  const openEditModal = (subject: Subject) => {
    setEditSubject(subject);
    setEditForm({
      code: subject.code,
      title: subject.title,
      units: subject.units,
      schedule: subject.schedule,
      room: subject.room,
      facultyId: subject.facultyId ?? "",
      programCode: subject.program_code ?? subject.program ?? programOptions[0]?.code ?? DEFAULT_PROGRAMS[0].code,
      yearLevel: normalizeYearLabel(subject.year_level ?? subject.yearLevel),
      semester: normalizeSemesterLabel(subject.semester),
      academicYear: String((subject as Subject & { academic_year?: string | null }).academic_year ?? subject.academicYear ?? ACADEMIC_YEARS[0]),
    });
  };

  const closeEditModal = () => {
    setEditSubject(null);
    setEditForm(null);
    setIsSavingEdit(false);
  };

  const handleSaveEdit = async () => {
    if (!editSubject || !editForm) return;
    if (!editForm.code.trim() || !editForm.title.trim()) {
      showMessage("Subject code and name are required.", "error");
      return;
    }
    if (!editForm.programCode) {
      showMessage("Program is required.", "error");
      return;
    }
    if (!editForm.facultyId) {
      showMessage("Assigned Faculty is required.", "error");
      return;
    }

    setIsSavingEdit(true);
    try {
      const yearLevelNumber = editForm.yearLevel.match(/\d+/)?.[0] ?? editForm.yearLevel;
      const isScheduleChanged = editForm.schedule.trim() !== editSubject.schedule;
      const isRoomChanged = editForm.room.trim() !== editSubject.room;

      await updateSubject(editSubject.id, {
        code: editForm.code.trim().toUpperCase(),
        title: editForm.title.trim(),
        units: editForm.units,
        schedule: editForm.schedule.trim() || "TBA",
        room: editForm.room.trim() || "TBA",
        facultyId: editForm.facultyId,
        program_code: editForm.programCode,
        year_level: yearLevelNumber,
        semester: editForm.semester,
        academicYear: editForm.academicYear,
      });

      // If schedule or room changed, notify all enrolled students
      if (isScheduleChanged || isRoomChanged) {
        try {
          const enrollments = await fetchAllEnrollments({
            subjectId: editSubject.id,
            status: "enrolled",
          });

          if (enrollments && enrollments.length > 0) {
            const changeDetails = [];
            if (isScheduleChanged) changeDetails.push(`Schedule: ${editForm.schedule || "TBA"}`);
            if (isRoomChanged) changeDetails.push(`Room: ${editForm.room || "TBA"}`);
            const message = `Updated: ${changeDetails.join(", ")}`;

            // Send notifications in parallel
            await Promise.all(
              enrollments.map((enrollment) =>
                notifyScheduleChange(enrollment.student_id, editSubject.title, message)
              )
            );
          }
        } catch (notifyError) {
          console.error("Failed to notify students of schedule change:", notifyError);
        }
      }

      notifySubjectChange();
      showMessage("Subject offering updated successfully.", "success");
      closeEditModal();
    } catch (error) {
      showMessage("Unable to save subject changes. Please try again.", "error");
      setIsSavingEdit(false);
    }
  };

  const handleDeleteSubject = async (subjectId: string) => {
    try {
      await removeSubject(subjectId);
      notifySubjectChange();
      showMessage("Subject offering deleted successfully.", "success");
    } catch (error) {
      showMessage("Unable to delete subject offering. Please try again.", "error");
    }
  };

  const handleCreateSubject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitAttempted(true);

    const errors = validateSubjectForm(subjectForm);
    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    try {
      const selectedFaculty = facultyOptions.find((faculty) => faculty.id === subjectForm.facultyId);
      const yearLevelNumber = subjectForm.yearLevel.match(/\d+/)?.[0] ?? subjectForm.yearLevel;
      await addSubject({
        code: subjectForm.code.trim().toUpperCase(),
        title: subjectForm.title.trim(),
        units: subjectForm.units,
        schedule: subjectForm.schedule.trim() || "TBA",
        room: subjectForm.room.trim() || "TBA",
        facultyId: subjectForm.facultyId,
        program_code: subjectForm.programCode,
        year_level: yearLevelNumber,
        semester: subjectForm.semester,
        academicYear: subjectForm.academicYear,
      });
      showMessage(
        `Subject Offering Created Successfully: ${subjectForm.code.toUpperCase()} - ${subjectForm.title.trim()} assigned to ${selectedFaculty?.name ?? "faculty"}`,
        "success"
      );
      setSubjectForm({
        code: "",
        title: "",
        units: 3,
        schedule: "",
        room: "",
        facultyId: "",
        programCode: programOptions[0]?.code ?? DEFAULT_PROGRAMS[0].code,
        yearLevel: YEAR_LEVELS[0],
        semester: SEMESTER_OPTIONS[0],
        academicYear: ACADEMIC_YEARS[0],
      });
      setFacultySearch("");
      setFormErrors({});
      setTouchedFields({});
      setIsSubmitAttempted(false);
      notifySubjectChange();
    } catch (error) {
      showMessage("Unable to create subject offering. Please check your input and try again.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Subject Offerings Management</h1>
        <p className="text-sm text-muted-foreground">Create and manage subject offerings for curriculum and faculty assignment.</p>
      </div>

      {message ? (
        <div className={`rounded-xl border px-4 py-3 text-sm ${
          messageType === "success"
            ? "border-success/20 bg-success/10 text-success-foreground" 
            : "border-destructive/20 bg-destructive/10 text-destructive-foreground"
        }`}>
          {message}
        </div>
      ) : null}

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <Plus className="h-5 w-5" /> Create Subject Offering
        </h2>
        <form onSubmit={handleCreateSubject} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-muted-foreground">
              Subject Code <span className="text-destructive">*</span>
              <input
                type="text"
                value={subjectForm.code}
                onChange={(e) => {
                  setSubjectForm((prev) => ({ ...prev, code: e.target.value }));
                  clearFieldError("code", e.target.value);
                }}
                onBlur={() => handleFieldBlur("code")}
                placeholder="e.g., AIS301"
                className="input mt-2"
                autoComplete="off"
                spellCheck="false"
              />
              {shouldShowFieldError("code") ? (
                <p className="text-xs text-destructive mt-1">{formErrors.code}</p>
              ) : null}
            </label>
            <label className="block text-sm font-medium text-muted-foreground">
              Subject Name <span className="text-destructive">*</span>
              <input
                type="text"
                value={subjectForm.title}
                onChange={(e) => {
                  setSubjectForm((prev) => ({ ...prev, title: e.target.value }));
                  clearFieldError("title", e.target.value);
                }}
                onBlur={() => handleFieldBlur("title")}
                placeholder="e.g., Advanced Accounting 1"
                className="input mt-2"
              />
              {shouldShowFieldError("title") ? (
                <p className="text-xs text-destructive mt-1">{formErrors.title}</p>
              ) : null}
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium text-muted-foreground">
              Program <span className="text-destructive">*</span>
              <select
                value={subjectForm.programCode}
                onChange={(e) => {
                  setSubjectForm((prev) => ({ ...prev, programCode: e.target.value }));
                  clearFieldError("programCode", e.target.value);
                }}
                onBlur={() => handleFieldBlur("programCode")}
                className="input mt-2"
              >
                {programOptions.map((program) => (
                  <option key={program.code} value={program.code}>{program.name}</option>
                ))}
              </select>
              {shouldShowFieldError("programCode") ? (
                <p className="text-xs text-destructive mt-1">{formErrors.programCode}</p>
              ) : null}
            </label>
            <label className="block text-sm font-medium text-muted-foreground">
              Year Level <span className="text-destructive">*</span>
              <select
                value={subjectForm.yearLevel}
                onChange={(e) => {
                  setSubjectForm((prev) => ({ ...prev, yearLevel: e.target.value }));
                  clearFieldError("yearLevel", e.target.value);
                }}
                onBlur={() => handleFieldBlur("yearLevel")}
                className="input mt-2"
              >
                {YEAR_LEVELS.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              {shouldShowFieldError("yearLevel") ? (
                <p className="text-xs text-destructive mt-1">{formErrors.yearLevel}</p>
              ) : null}
            </label>
            <label className="block text-sm font-medium text-muted-foreground">
              Semester <span className="text-destructive">*</span>
              <select
                value={subjectForm.semester}
                onChange={(e) => {
                  setSubjectForm((prev) => ({ ...prev, semester: e.target.value }));
                  clearFieldError("semester", e.target.value);
                }}
                onBlur={() => handleFieldBlur("semester")}
                className="input mt-2"
              >
                {SEMESTER_OPTIONS.map((semester) => (
                  <option key={semester} value={semester}>{semester}</option>
                ))}
              </select>
              {shouldShowFieldError("semester") ? (
                <p className="text-xs text-destructive mt-1">{formErrors.semester}</p>
              ) : null}
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium text-muted-foreground">
              Academic Year <span className="text-destructive">*</span>
              <select
                value={subjectForm.academicYear}
                onChange={(e) => {
                  setSubjectForm((prev) => ({ ...prev, academicYear: e.target.value }));
                  clearFieldError("academicYear", e.target.value);
                }}
                onBlur={() => handleFieldBlur("academicYear")}
                className="input mt-2"
              >
                {ACADEMIC_YEARS.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              {shouldShowFieldError("academicYear") ? (
                <p className="text-xs text-destructive mt-1">{formErrors.academicYear}</p>
              ) : null}
            </label>
            <label className="block text-sm font-medium text-muted-foreground">
              Units <span className="text-destructive">*</span>
              <input
                type="number"
                min={1}
                value={subjectForm.units}
                onChange={(e) => {
                  const value = Number(e.target.value || "0");
                  setSubjectForm((prev) => ({ ...prev, units: value }));
                  clearFieldError("units", value);
                }}
                onBlur={() => handleFieldBlur("units")}
                className="input mt-2"
              />
              {shouldShowFieldError("units") ? (
                <p className="text-xs text-destructive mt-1">{formErrors.units}</p>
              ) : null}
            </label>
            <label className="block text-sm font-medium text-muted-foreground">
              Assigned Faculty <span className="text-destructive">*</span>
              <div className="mt-2 space-y-2">
                <div className="relative">
                  <input
                    value={facultySearch}
                    onChange={(e) => setFacultySearch(e.target.value)}
                    placeholder="Search faculty"
                    className="input w-full pr-10"
                  />
                  <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </div>
                <select
                  value={subjectForm.facultyId}
                  onChange={(e) => {
                    setSubjectForm((prev) => ({ ...prev, facultyId: e.target.value }));
                    clearFieldError("facultyId", e.target.value);
                  }}
                  onBlur={() => handleFieldBlur("facultyId")}
                  className="input w-full"
                >
                  <option value="">Select Faculty</option>
                  {facultyOptions
                    .filter((faculty) => {
                      const search = facultySearch.toLowerCase();
                      return (
                        faculty.id === subjectForm.facultyId ||
                        faculty.name.toLowerCase().includes(search) ||
                        faculty.email?.toLowerCase().includes(search) ||
                        faculty.department?.toLowerCase().includes(search)
                      );
                    })
                    .map((faculty) => {
                      const label = `${faculty.name}${faculty.email ? ` (${faculty.email})` : faculty.department ? ` (${faculty.department})` : ""}`;
                      return (
                        <option key={faculty.id} value={faculty.id}>
                          {label}
                        </option>
                      );
                    })}
                </select>
                {facultyOptions.length === 0 ? (
                  <p className="text-xs text-muted-foreground mt-1">No faculty members available. Please add faculty or refresh the page.</p>
                ) : null}
                {facultyOptions.length > 0 && facultySearch.trim().length > 0 &&
                  facultyOptions.filter((faculty) => {
                    const search = facultySearch.toLowerCase();
                    return (
                      faculty.id === subjectForm.facultyId ||
                      faculty.name.toLowerCase().includes(search) ||
                      faculty.email?.toLowerCase().includes(search) ||
                      faculty.department?.toLowerCase().includes(search)
                    );
                  }).length === 0 ? (
                  <p className="text-xs text-muted-foreground mt-1">No faculty match your search.</p>
                ) : null}
                {shouldShowFieldError("facultyId") ? (
                  <p className="text-xs text-destructive mt-1">{formErrors.facultyId}</p>
                ) : null}
              </div>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-muted-foreground">
              Schedule
              <input 
                value={subjectForm.schedule} 
                onChange={(e) => setSubjectForm({ ...subjectForm, schedule: e.target.value })} 
                placeholder="e.g., MWF 9:00-10:00"
                className="input mt-2" 
              />
            </label>
            <label className="block text-sm font-medium text-muted-foreground">
              Room
              <input 
                value={subjectForm.room} 
                onChange={(e) => setSubjectForm({ ...subjectForm, room: e.target.value })} 
                placeholder="e.g., A101"
                className="input mt-2" 
              />
            </label>
          </div>
          {Object.keys(formErrors).length > 0 && isSubmitAttempted ? (
            <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive-foreground">
              <p className="font-semibold">Please complete all required fields:</p>
              <ul className="mt-2 list-disc pl-5 space-y-1">
                {Object.values(formErrors).map((error, index) => (
                  <li key={`${error}-${index}`}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
              <Plus className="h-4 w-4" /> Save Offering
            </button>
          </div>
        </form>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Programs</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{summaryData.programCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Total Subjects</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{summaryData.totalSubjects}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Subject Offerings</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{summaryData.subjectOfferings}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Assigned Faculty</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{summaryData.assignedFaculty}</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">View Subject Offerings</h2>
            <p className="text-sm text-muted-foreground">Filter and review offerings by program, year level, semester, and academic year.</p>
          </div>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">{filteredSubjects.length} offering{filteredSubjects.length !== 1 ? 's' : ''}</span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="block text-sm font-medium text-muted-foreground">
            Program
            <select value={filterProgram} onChange={(e) => setFilterProgram(e.target.value)} className="input mt-2">
              <option value="all">All Programs</option>
              {programOptions.map((option) => (
                <option key={option.code} value={option.code}>{option.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-muted-foreground">
            Year Level
            <select value={filterYearLevel} onChange={(e) => setFilterYearLevel(e.target.value)} className="input mt-2">
              <option value="all">All Year Levels</option>
              {YEAR_LEVELS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-muted-foreground">
            Semester
            <select value={filterSemester} onChange={(e) => setFilterSemester(e.target.value)} className="input mt-2">
              <option value="all">All Semesters</option>
              {SEMESTER_OPTIONS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-muted-foreground">
            Academic Year
            <select value={filterAcademicYear} onChange={(e) => setFilterAcademicYear(e.target.value)} className="input mt-2">
              <option value="all">All Academic Years</option>
              {ACADEMIC_YEARS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-muted-foreground">
            Search Subject
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, title, program"
              className="input mt-2"
            />
          </label>
        </div>

        <div className="mt-6 space-y-6">
          {subjectGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-muted/60 bg-muted/10 p-8 text-center text-sm text-muted-foreground">
              No subject offerings match your filters.
            </div>
          ) : (
            subjectGroups.map((programGroup) => (
              <div key={programGroup.programCode} className="rounded-xl border border-muted/70 bg-muted/5 p-4">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Program</p>
                    <h3 className="text-lg font-semibold text-foreground">{programGroup.programName}</h3>
                  </div>
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary-foreground">
                    {programGroup.years.reduce((count, yearGroup) => count + yearGroup.semesters.reduce((sum, semesterGroup) => sum + semesterGroup.subjects.length, 0), 0)} subjects
                  </span>
                </div>

                <div className="space-y-5">
                  {programGroup.years.map((yearGroup) => (
                    <div key={yearGroup.yearLevel} className="rounded-xl border border-muted/50 bg-card p-4">
                      <div className="mb-4">
                        <p className="text-sm font-medium text-muted-foreground">{yearGroup.yearLevel}</p>
                      </div>

                      <div className="space-y-5">
                        {yearGroup.semesters.map((semesterGroup) => (
                          <div key={semesterGroup.semester}>
                            <div className="mb-2 flex items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-foreground">{semesterGroup.semester}</p>
                                <p className="text-xs text-muted-foreground">{semesterGroup.subjects.length} subject{semesterGroup.subjects.length === 1 ? "" : "s"}</p>
                              </div>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="min-w-full text-sm">
                                <thead>
                                  <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="px-4 py-3">Subject Code</th>
                                    <th className="px-4 py-3">Subject Name</th>
                                    <th className="px-4 py-3">Units</th>
                                    <th className="px-4 py-3">Faculty</th>
                                    <th className="px-4 py-3">Schedule</th>
                                    <th className="px-4 py-3">Room</th>
                                    <th className="px-4 py-3">Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {semesterGroup.subjects.map((subject) => {
                                    const instructorLabel = getInstructorLabel(subject.instructor);
                                    const actionsEnabled = user?.role === "registrar";

                                    return (
                                      <motion.tr key={subject.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="border-b last:border-0 hover:bg-muted/30">
                                        <td className="px-4 py-3 font-medium text-foreground">{subject.code}</td>
                                        <td className="px-4 py-3 text-muted-foreground">{subject.title}</td>
                                        <td className="px-4 py-3 text-muted-foreground">{subject.units}</td>
                                        <td className="px-4 py-3 text-muted-foreground">{instructorLabel}</td>
                                        <td className="px-4 py-3 text-muted-foreground">{subject.schedule}</td>
                                        <td className="px-4 py-3 text-muted-foreground">{subject.room}</td>
                                        <td className="px-4 py-3 space-x-1 whitespace-nowrap">
                                          <button
                                            type="button"
                                            onClick={() => openViewModal(subject)}
                                            disabled={!actionsEnabled}
                                            className="inline-flex items-center gap-1 rounded-lg border border-muted/70 bg-muted/10 px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-60"
                                          >
                                            <Eye className="h-3.5 w-3.5" /> View
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openEditModal(subject)}
                                            disabled={!actionsEnabled}
                                            className="inline-flex items-center gap-1 rounded-lg border border-muted/70 bg-muted/10 px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-60"
                                          >
                                            <Edit3 className="h-3.5 w-3.5" /> Edit
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openReassignModal(subject)}
                                            disabled={!actionsEnabled}
                                            className="inline-flex items-center gap-1 rounded-lg border border-muted/70 bg-muted/10 px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-60"
                                          >
                                            <Users className="h-3.5 w-3.5" /> Reassign
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteSubject(subject.id)}
                                            disabled={!actionsEnabled}
                                            className="inline-flex items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-60"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" /> Delete
                                          </button>
                                        </td>
                                      </motion.tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Dialog open={Boolean(viewSubject)} onOpenChange={closeViewModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>View Subject Offering</DialogTitle>
            <DialogDescription>Review the offering details and assigned faculty.</DialogDescription>
          </DialogHeader>
          {viewSubject ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Subject Code</p>
                  <p className="mt-1 text-foreground">{viewSubject.code}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Subject Title</p>
                  <p className="mt-1 text-foreground">{viewSubject.title}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Program</p>
                  <p className="mt-1 text-foreground">{normalizeProgram(viewSubject.program ?? viewSubject.program_code)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Year Level</p>
                  <p className="mt-1 text-foreground">{normalizeYearLabel(viewSubject.year_level ?? viewSubject.yearLevel)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Semester</p>
                  <p className="mt-1 text-foreground">{normalizeSemesterLabel(viewSubject.semester)}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Assigned Faculty</p>
                  <p className="mt-1 text-foreground">{viewSubject.facultyName ?? getInstructorLabel(viewSubject.instructor)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Schedule</p>
                  <p className="mt-1 text-foreground">{viewSubject.schedule}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Room</p>
                  <p className="mt-1 text-foreground">{viewSubject.room}</p>
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button onClick={closeViewModal}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editSubject && editForm)} onOpenChange={closeEditModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Subject Offering</DialogTitle>
            <DialogDescription>Update subject details and assigned faculty.</DialogDescription>
          </DialogHeader>
          {editForm ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-muted-foreground">
                  Subject Code
                  <input
                    value={editForm.code}
                    onChange={(e) => setEditForm({ ...editForm, code: e.target.value })}
                    className="input mt-2"
                  />
                </label>
                <label className="block text-sm font-medium text-muted-foreground">
                  Subject Name
                  <input
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="input mt-2"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-sm font-medium text-muted-foreground">
                  Program
                  <select
                    value={editForm.programCode}
                    onChange={(e) => setEditForm({ ...editForm, programCode: e.target.value })}
                    className="input mt-2"
                  >
                    {programOptions.map((program) => (
                      <option key={program.code} value={program.code}>{program.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-muted-foreground">
                  Year Level
                  <select
                    value={editForm.yearLevel}
                    onChange={(e) => setEditForm({ ...editForm, yearLevel: e.target.value })}
                    className="input mt-2"
                  >
                    {YEAR_LEVELS.map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-muted-foreground">
                  Semester
                  <select
                    value={editForm.semester}
                    onChange={(e) => setEditForm({ ...editForm, semester: e.target.value })}
                    className="input mt-2"
                  >
                    {SEMESTER_OPTIONS.map((semester) => (
                      <option key={semester} value={semester}>{semester}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-sm font-medium text-muted-foreground">
                  Units
                  <input
                    type="number"
                    min={1}
                    value={editForm.units}
                    onChange={(e) => setEditForm({ ...editForm, units: Number(e.target.value) })}
                    className="input mt-2"
                  />
                </label>
                <label className="block text-sm font-medium text-muted-foreground">
                  Assigned Faculty
                  <select
                    value={editForm.facultyId}
                    onChange={(e) => setEditForm({ ...editForm, facultyId: e.target.value })}
                    className="input mt-2"
                  >
                    <option value="">Select Faculty</option>
                    {facultyOptions.map((faculty) => (
                      <option key={faculty.id} value={faculty.id}>{faculty.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-muted-foreground">
                  Academic Year
                  <select
                    value={editForm.academicYear}
                    onChange={(e) => setEditForm({ ...editForm, academicYear: e.target.value })}
                    className="input mt-2"
                  >
                    {ACADEMIC_YEARS.map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-muted-foreground">
                  Schedule
                  <input
                    value={editForm.schedule}
                    onChange={(e) => setEditForm({ ...editForm, schedule: e.target.value })}
                    className="input mt-2"
                  />
                </label>
                <label className="block text-sm font-medium text-muted-foreground">
                  Room
                  <input
                    value={editForm.room}
                    onChange={(e) => setEditForm({ ...editForm, room: e.target.value })}
                    className="input mt-2"
                  />
                </label>
              </div>
            </div>
          ) : null}
          <DialogFooter className="justify-between">
            <Button variant="secondary" onClick={closeEditModal}>Cancel</Button>
            <Button disabled={isSavingEdit} onClick={handleSaveEdit}>{isSavingEdit ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reassignSubject)} onOpenChange={closeReassignModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Reassign Faculty</DialogTitle>
            <DialogDescription>Select a new faculty member to assign to this offering.</DialogDescription>
          </DialogHeader>
          {reassignSubject ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Subject</p>
                <p className="mt-1 text-foreground">{reassignSubject.code} — {reassignSubject.title}</p>
              </div>
              <label className="block text-sm font-medium text-muted-foreground">
                Assigned Faculty
                <select
                  value={reassignFacultyId}
                  onChange={(e) => setReassignFacultyId(e.target.value)}
                  className="input mt-2"
                >
                  <option value="">Select Faculty</option>
                  {facultyOptions.map((faculty) => (
                    <option key={faculty.id} value={faculty.id}>{faculty.name}</option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
          <DialogFooter className="justify-between">
            <Button variant="secondary" onClick={closeReassignModal}>Cancel</Button>
            <Button disabled={isSavingReassignment} onClick={handleSaveReassignment}>{isSavingReassignment ? "Saving..." : "Save Assignment"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
