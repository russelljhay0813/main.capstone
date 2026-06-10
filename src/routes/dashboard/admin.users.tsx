import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { COURSES } from "@/lib/courses";
import { generateSecurePassword } from "@/lib/password-utils";
import { fetchStudents, fetchUsers, fetchSubjects, assignFacultyToSubject, fetchAllEnrollments, type StaffUser, type StudentRegistration, type Subject, type Enrollment } from "@/lib/api";
import { Users, Search, UserCheck, UserX, Shield, Plus, Edit3, Trash2, Unlock, CheckCircle2, XCircle, Loader2, BookPlus, Users2, ChevronRight, BookOpen, GraduationCap } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { AccountCredentialsDialog, type AccountCredentials } from "@/components/AccountCredentialsDialog";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard/admin/users")({
  component: AdminUsers,
});

// The `COURSES` list in `src/lib/courses.ts` is the single source of truth for programs.

type StaffRole = "Faculty" | "Finance" | "Registrar" | "Administrator";
type AdminRole = StaffRole | "Finance" | "Student";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: "Active" | "Inactive";
  program: string;
  createdAt: string;
  username: string;
  tempPassword: string;
};

const roles = ["All", "Student", "Faculty", "Finance", "Registrar", "Administrator"] as const;
const staffRoles = ["Faculty", "Finance", "Registrar", "Administrator"] as const;
const yearLevels = ["1", "2", "3", "4"] as const;

const rolePrefixMap: Record<StaffRole, string> = {
  Faculty: "faculty",
  "Finance": "finance",
  Registrar: "registrar",
  Administrator: "admin",
};

const backendRoleMap: Record<StaffRole, "faculty" | "finance" | "registrar" | "admin"> = {
  Faculty: "faculty",
  "Finance": "finance",
  Registrar: "registrar",
  Administrator: "admin",
};

function generateStaffUsername(role: StaffRole, existingUsers: AdminUser[]) {
  const prefix = rolePrefixMap[role];
  const existingNumbers = existingUsers
    .filter((user) => user.role === role)
    .map((user) => {
      const matches = user.username.match(/(\d+)$/);
      return matches ? Number(matches[1]) : 0;
    })
    .filter((num) => num > 0);

  const highest = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
  return `${prefix}${String(highest + 1).padStart(3, "0")}`;
}

function parseFullName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts.shift() || "";
  const lastName = parts.length > 0 ? parts.pop()! : "";
  const middleName = parts.join(" ");
  return { firstName, middleName, lastName };
}

function generateId(role: AdminUser["role"]) {
  const prefix =
    role === "Student"
      ? "STU"
      : role === "Faculty"
      ? "FAC"
      : role === "Finance"
      ? "FIN"
      : role === "Registrar"
      ? "REG"
      : "ADM";
  return `${prefix}-${Math.floor(100 + Math.random() * 900)}`;
}

const roleLabels: Record<string, AdminUser["role"]> = {
  faculty: "Faculty",
  finance: "Finance",
  registrar: "Registrar",
  admin: "Administrator",
};

function mapStaffUser(account: StaffUser): AdminUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: roleLabels[account.role?.toLowerCase()] ?? "Administrator",
    status: account.status?.toLowerCase() === "active" ? "Active" : "Inactive",
    program: account.department ?? "",
    createdAt: account.createdAt ? new Date(account.createdAt).toLocaleDateString() : "",
    username: account.username ?? "",
    tempPassword: "",
  };
}

function mapStudentUser(student: StudentRegistration): AdminUser {
  return {
    id: student.studentId,
    name: `${student.firstName} ${student.lastName}`,
    email: student.email,
    role: "Student",
    status: ["approved", "draft"].includes(student.status?.toLowerCase()) ? "Active" : "Inactive",
    program: student.program_code ?? "",
    createdAt: student.submittedAt ? new Date(student.submittedAt).toLocaleDateString() : "",
    username: (student as StudentRegistration & { username?: string | null }).username ?? student.studentId,
    tempPassword: "",
  };
}

type StudentForm = {
  firstName: string;
  lastName: string;
  middleName: string;
  email: string;
  program_code: string;
  year_level: string;
};

const defaultStudentForm: StudentForm = {
  firstName: "",
  lastName: "",
  middleName: "",
  email: "",
  program_code: "",
  year_level: "",
};

type OtherUserForm = {
  id: string;
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  role: StaffRole;
  status: AdminUser["status"];
  program: string;
  createdAt: string;
  username: string;
  tempPassword: string;
};

const defaultOtherUserForm: OtherUserForm = {
  id: "",
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  role: "Faculty",
  status: "Active",
  program: "",
  createdAt: new Date().toLocaleDateString(),
  username: "",
  tempPassword: "",
};

function AdminUsers() {
  const { user } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<typeof roles[number]>("All");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [createStudentDialogOpen, setCreateStudentDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [form, setForm] = useState<OtherUserForm>(defaultOtherUserForm);
  const [studentForm, setStudentForm] = useState<StudentForm>(defaultStudentForm);
  const [notification, setNotification] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [credentials, setCredentials] = useState<AccountCredentials | null>(null);
  const [showCredentials, setShowCredentials] = useState(false);
  
  // Subject assignment states
  const [assignSubjectsDialogOpen, setAssignSubjectsDialogOpen] = useState(false);
  const [selectedFacultyForAssignment, setSelectedFacultyForAssignment] = useState<AdminUser | null>(null);
  const [availableSubjects, setAvailableSubjects] = useState<Subject[]>([]);
  const [assignedSubjects, setAssignedSubjects] = useState<Subject[]>([]);
  const [subjectSearch, setSubjectSearch] = useState("");
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [isAssigning, setIsAssigning] = useState(false);

  // Enrolled students states
  const [studentsDialogOpen, setStudentsDialogOpen] = useState(false);
  const [enrolledStudents, setEnrolledStudents] = useState<Enrollment[]>([]);
  const [selectedSubjectForStudents, setSelectedSubjectForStudents] = useState<Subject | null>(null);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);

  const loadUsers = async () => {
    try {
      const [staffAccounts, studentAccounts] = await Promise.all([fetchUsers(), fetchStudents()]);
      setUsers([...staffAccounts.map(mapStaffUser), ...studentAccounts.map(mapStudentUser)]);
    } catch (error) {
      setUsers([]);
      toast.error(error instanceof Error ? error.message : "Unable to load users");
    }
  };

  const loadAssignedSubjects = async (facultyId: string) => {
    try {
      const subjects = await fetchSubjects({ facultyId });
      setAssignedSubjects(subjects);
    } catch (error) {
      console.error("Failed to load assigned subjects:", error);
    }
  };

  const viewEnrolledStudents = async (subject: Subject) => {
    setSelectedSubjectForStudents(subject);
    setStudentsDialogOpen(true);
    setIsLoadingStudents(true);
    try {
      const enrollments = await fetchAllEnrollments({ subjectId: subject.id, status: "enrolled" });
      setEnrolledStudents(enrollments);
    } catch (error) {
      toast.error("Failed to load enrolled students");
    } finally {
      setIsLoadingStudents(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin" || user?.role === "registrar") {
      loadUsers();
    }
  }, [user?.role]);

  if (!user || (user.role !== "admin" && user.role !== "registrar")) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">Access denied</h1>
          <p className="text-sm text-muted-foreground">This section is restricted to administrators and registrar staff.</p>
        </div>
      </div>
    );
  }

  const filtered = useMemo(
    () =>
      users.filter((u) => {
        const query = `${u.name} ${u.id} ${u.email} ${u.role}`.toLowerCase();
        const matchSearch = query.includes(search.toLowerCase());
        const matchRole = roleFilter === "All" || u.role === roleFilter;
        return matchSearch && matchRole;
      }),
    [users, search, roleFilter],
  );

  const filteredSubjects = useMemo(
    () =>
      availableSubjects.filter((s) => {
        const query = `${s.code} ${s.title}`.toLowerCase();
        return query.includes(subjectSearch.toLowerCase());
      }),
    [availableSubjects, subjectSearch],
  );

  const subjectsBySemester = useMemo(() => {
    const groups: Record<string, Subject[]> = {};
    filteredSubjects.forEach((s) => {
      const sem = s.semester || "Other";
      if (!groups[sem]) groups[sem] = [];
      groups[sem].push(s);
    });
    
    return Object.keys(groups)
      .sort((a, b) => {
        const order = ["1st Semester", "2nd Semester", "Summer"];
        const aIdx = order.findIndex(o => a.includes(o));
        const bIdx = order.findIndex(o => b.includes(o));
        if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
        return a.localeCompare(b);
      })
      .map((sem) => ({
        semester: sem,
        subjects: groups[sem],
      }));
  }, [filteredSubjects]);

  const assignedBySemester = useMemo(() => {
    const groups: Record<string, Subject[]> = {};
    assignedSubjects.forEach((s) => {
      const sem = s.semester || "Other";
      if (!groups[sem]) groups[sem] = [];
      groups[sem].push(s);
    });
    
    return Object.keys(groups)
      .sort((a, b) => {
        const order = ["1st Semester", "2nd Semester", "Summer"];
        const aIdx = order.findIndex(o => a.includes(o));
        const bIdx = order.findIndex(o => b.includes(o));
        if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
        return a.localeCompare(b);
      })
      .map((sem) => ({
        semester: sem,
        subjects: groups[sem],
      }));
  }, [assignedSubjects]);

  const totals = {
    total: users.length,
    active: users.filter((u) => u.status === "Active").length,
    inactive: users.filter((u) => u.status === "Inactive").length,
    student: users.filter((u) => u.role === "Student").length,
    faculty: users.filter((u) => u.role === "Faculty").length,
    registrar: users.filter((u) => u.role === "Registrar").length,
    finance: users.filter((u) => u.role === "Finance").length,
  };

  const openCreateDialog = () => {
    const role = defaultOtherUserForm.role;
    setEditingUser(null);
    setForm({
      ...defaultOtherUserForm,
      createdAt: new Date().toLocaleDateString(),
      role,
      username: generateStaffUsername(role, users),
      tempPassword: generateSecurePassword(),
    });
    setDialogOpen(true);
  };

  const openCreateStudentDialog = () => {
    setStudentForm(defaultStudentForm);
    setCreateStudentDialogOpen(true);
  };

  const openEditDialog = (userToEdit: AdminUser) => {
    const parsedName = parseFullName(userToEdit.name);
    setEditingUser(userToEdit);
    setForm({
      id: userToEdit.id,
      firstName: parsedName.firstName,
      middleName: parsedName.middleName,
      lastName: parsedName.lastName,
      email: userToEdit.email,
      role: userToEdit.role as StaffRole,
      status: userToEdit.status,
      program: userToEdit.program,
      createdAt: userToEdit.createdAt,
      username: userToEdit.username,
      tempPassword: userToEdit.tempPassword,
    });
    setDialogOpen(true);
  };

  const resetPassword = async (id: string) => {
    const tempPassword = generateSecurePassword();
    const user = users.find(u => u.id === id);
    if (!user) return;

    try {
      const apiUrl = user.role === "Student"
        ? `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/students/${user.id}`
        : `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/users/${user.id}`;
      
      const response = await fetch(apiUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-User-Role": localStorage.getItem("bwest:role") || "admin",
          "X-User-ID": JSON.parse(localStorage.getItem("bwest:user") || "{}").id || ""
        },
        body: JSON.stringify({ password: tempPassword })
      });

      if (!response.ok) throw new Error("Failed to reset password");

      setUsers((current) =>
        current.map((u) => (u.id === id ? { ...u, tempPassword } : u)),
      );
      setNotification(`Password reset for account ${id}. Temporary password: ${tempPassword}`);
      toast.success("Password reset successfully");
    } catch (error) {
      toast.error("Failed to reset password");
    }
  };

  const toggleStatus = async (id: string) => {
    const user = users.find(u => u.id === id);
    if (!user) return;
    
    const newStatus = user.status === "Active" ? "Inactive" : "Active";
    const backendStatus = newStatus.toLowerCase();

    try {
      const apiUrl = user.role === "Student"
        ? `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/students/${user.id}`
        : `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/users/${user.id}`;
      
      const response = await fetch(apiUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-User-Role": localStorage.getItem("bwest:role") || "admin",
          "X-User-ID": JSON.parse(localStorage.getItem("bwest:user") || "{}").id || ""
        },
        body: JSON.stringify({ status: backendStatus })
      });

      if (!response.ok) throw new Error("Failed to update status");

      setUsers((current) =>
        current.map((u) =>
          u.id === id ? { ...u, status: newStatus } : u,
        ),
      );
      toast.success(`Account status updated to ${newStatus}`);
    } catch (error) {
      toast.error("Failed to update status");
    }
  };

  const deleteUser = async (id: string) => {
    const user = users.find(u => u.id === id);
    if (!user) return;

    if (!confirm(`Are you sure you want to delete account ${user.name}? This action cannot be undone.`)) {
      return;
    }

    try {
      const apiUrl = user.role === "Student"
        ? `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/students/${user.id}`
        : `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/users/${user.id}`;
      
      const response = await fetch(apiUrl, {
        method: "DELETE",
        headers: {
          "X-User-Role": localStorage.getItem("bwest:role") || "admin",
          "X-User-ID": JSON.parse(localStorage.getItem("bwest:user") || "{}").id || ""
        }
      });

      if (!response.ok) throw new Error("Failed to delete user");

      setUsers((current) => current.filter((u) => u.id !== id));
      setNotification(`User ${id} has been deleted from the system.`);
      toast.success("Account deleted successfully");
    } catch (error) {
      toast.error("Failed to delete account");
    }
  };

  const handleOpenAssignSubjects = async (faculty: AdminUser) => {
    setSelectedFacultyForAssignment(faculty);
    setSelectedSubjectIds([]);
    setSubjectSearch("");
    setAssignSubjectsDialogOpen(true);
    setIsLoading(true);
    try {
      const subjects = await fetchSubjects();
      setAvailableSubjects(subjects);
      await loadAssignedSubjects(faculty.id);
    } catch (error) {
      toast.error("Failed to load subjects");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSubjectSelection = (subjectId: string) => {
    setSelectedSubjectIds(prev => 
      prev.includes(subjectId) 
        ? prev.filter(id => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  const handleAssignSubjects = async () => {
    if (!selectedFacultyForAssignment) {
      toast.error("No faculty selected for assignment");
      return;
    }
    if (selectedSubjectIds.length === 0) {
      toast.error("Please select at least one subject");
      return;
    }

    console.log("Starting assignment for faculty:", selectedFacultyForAssignment.id, "Subjects:", selectedSubjectIds);
    const toastId = toast.loading(`Assigning ${selectedSubjectIds.length} subjects to ${selectedFacultyForAssignment.name}...`);
    setIsAssigning(true);
    
    try {
      let successCount = 0;
      for (const subjectId of selectedSubjectIds) {
        try {
          await assignFacultyToSubject(subjectId, selectedFacultyForAssignment.id);
          successCount++;
        } catch (err) {
          console.error(`Failed to assign subject ${subjectId}:`, err);
          // Continue with others but we'll report the partial failure
        }
      }
      
      if (successCount === selectedSubjectIds.length) {
        toast.success(`Successfully assigned all ${selectedSubjectIds.length} subjects to ${selectedFacultyForAssignment.name}`, {
          id: toastId,
        });
        await loadAssignedSubjects(selectedFacultyForAssignment.id);
        setSelectedSubjectIds([]);
      } else if (successCount > 0) {
        toast.warning(`Assigned ${successCount} of ${selectedSubjectIds.length} subjects. Some assignments failed.`, {
          id: toastId,
        });
        await loadAssignedSubjects(selectedFacultyForAssignment.id);
        setSelectedSubjectIds([]);
      } else {
        throw new Error("All assignments failed");
      }
    } catch (error) {
      console.error("Assignment error:", error);
      toast.error(error instanceof Error ? `Assignment failed: ${error.message}` : "Failed to assign subjects. Please try again.", {
        id: toastId,
      });
    } finally {
      setIsAssigning(false);
    }
  };

  const saveUser = async () => {
    const createdAt = form.createdAt || new Date().toLocaleDateString();
    const username = editingUser ? form.username : generateStaffUsername(form.role, users);
    const tempPassword = editingUser ? form.tempPassword : generateSecurePassword();
    const fullName = [form.firstName.trim(), form.middleName.trim(), form.lastName.trim()]
      .filter(Boolean)
      .join(" ");

    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim()) {
      toast.error("Please fill in first name, last name, and email address.");
      return;
    }

    if (form.role === "Faculty" && !form.program.trim()) {
      toast.error("Please select a department for the faculty account.");
      return;
    }

    if (editingUser) {
      const isStudent = editingUser.role === "Student";
      const apiUrl = isStudent
        ? `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/students/${editingUser.id}`
        : `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/users/${editingUser.id}`;

      try {
        const backendRole = isStudent ? "student" : backendRoleMap[form.role];
        const payload = isStudent 
          ? { firstName: form.firstName, lastName: form.lastName, middleName: form.middleName, email: form.email, status: form.status.toLowerCase() }
          : { name: fullName, email: form.email, role: backendRole, status: form.status.toLowerCase(), department: form.program };

        const response = await fetch(apiUrl, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-User-Role": localStorage.getItem("bwest:role") || "admin",
            "X-User-ID": JSON.parse(localStorage.getItem("bwest:user") || "{}").id || ""
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) throw new Error("Failed to update user");

        setUsers((current) =>
          current.map((user) =>
            user.id === editingUser.id
              ? {
                  ...user,
                  name: fullName,
                  email: form.email,
                  role: form.role,
                  status: form.status,
                  program: form.program,
                  username,
                  tempPassword,
                  createdAt,
                }
              : user,
          ),
        );
        setNotification(`Account ${editingUser.id} has been updated.`);
        toast.success("Account updated successfully");
        setDialogOpen(false);
      } catch (error) {
        toast.error("Failed to update account");
      }
    } else {
      const backendRole = backendRoleMap[form.role];
      if (!backendRole) {
        console.error("Critical: Role mapping failed for", form.role);
        toast.error(`Invalid staff role selected: ${form.role}`);
        return;
      }

      console.log(`Creating ${backendRole} account with username: ${username}`);
      const apiUrl = `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/users`;
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };

        // Use the authenticated user's role and ID from context if available
        if (user) {
          headers["X-User-Role"] = user.role;
          headers["X-User-ID"] = user.id;
        } else {
          // Fallback to localStorage
          const storedRole = localStorage.getItem("bwest:role");
          const storedUser = localStorage.getItem("bwest:user");
          if (storedRole) headers["X-User-Role"] = storedRole;
          if (storedUser) {
            try {
              const parsed = JSON.parse(storedUser) as { id?: string };
              if (parsed.id) {
                headers["X-User-ID"] = parsed.id;
              }
            } catch {
              // ignore invalid stored user
            }
          }
        }

        const response = await fetch(apiUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: fullName,
            email: form.email.trim(),
            username,
            password: tempPassword,
            role: backendRole,
            department: form.program.trim(),
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          let error;
          try {
            error = JSON.parse(errorText);
          } catch {
            error = { error: errorText };
          }
          throw new Error(error.error || `Server error: ${response.status}`);
        }

        const createdUser = await response.json();
        setUsers((current) => [
          {
            id: createdUser.id,
            name: fullName,
            email: form.email,
            role: form.role,
            status: form.status,
            program: form.program,
            createdAt: createdUser.createdAt || createdAt,
            username,
            tempPassword,
          },
          ...current,
        ]);
        setNotification(`Account Created Successfully. Role: ${form.role}. Username: ${username}. Temporary Password: ${tempPassword}`);
        setCredentials({
          success: true,
          role: form.role,
          fullName,
          email: form.email,
          username,
          tempPassword,
          department: form.program,
          message: `Account Created Successfully`,
        } as AccountCredentials);
        setShowCredentials(true);
      } catch (error) {
        if (error instanceof Error) {
          toast.error(`Unable to create account: ${error.message}`);
          return;
        }
        toast.error("Unable to create account. Please try again.");
      }
    }

    setDialogOpen(false);
  };

  const createStudentAccount = async () => {
    // Validate form
    if (!studentForm.firstName.trim() || !studentForm.lastName.trim() || !studentForm.email.trim() || !studentForm.program_code || !studentForm.year_level) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsLoading(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30-second timeout

      const apiUrl = `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/students/account-creation`;
      console.log("Creating student account via:", apiUrl);

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      
      // Use the authenticated user's role and ID from context if available
      if (user) {
        headers["X-User-Role"] = user.role;
        headers["X-User-ID"] = user.id;
      } else {
        // Fallback to localStorage
        const storedRole = localStorage.getItem("bwest:role");
        const storedUser = localStorage.getItem("bwest:user");
        if (storedRole) headers["X-User-Role"] = storedRole;
        if (storedUser) {
          try {
            const parsed = JSON.parse(storedUser) as { id?: string };
            if (parsed.id) {
              headers["X-User-ID"] = parsed.id;
            }
          } catch {
            // ignore invalid stored user
          }
        }
      }

      const response = await fetch(apiUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          firstName: studentForm.firstName.trim(),
          lastName: studentForm.lastName.trim(),
          middleName: studentForm.middleName.trim() || null,
          email: studentForm.email.trim(),
          program_code: studentForm.program_code,
          year_level: studentForm.year_level,
          educationLevel: "College",
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        let error;
        try {
          error = JSON.parse(errorText);
        } catch {
          error = { error: errorText };
        }
        throw new Error(error.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      const accountCredentials: AccountCredentials = {
        success: true,
        role: "Student",
        fullName: `${data.firstName} ${data.lastName}`,
        email: data.email,
        username: data.username,
        tempPassword: data.tempPassword,
        studentId: data.studentId,
        program_code: data.program_code,
        year_level: data.year_level,
        message: data.message,
      };

      // Show credentials dialog
      setCredentials(accountCredentials);
      setShowCredentials(true);

      await loadUsers();

      toast.success("Student account created successfully!");
      setCreateStudentDialogOpen(false);
      setStudentForm(defaultStudentForm);
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          toast.error("Request timeout - server took too long to respond");
        } else {
          toast.error(error.message);
        }
      } else {
        toast.error("Failed to create account");
      }
      console.error("Account creation error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">User Management</h1>
          <p className="text-sm text-muted-foreground">Create, edit, and manage system accounts for students, faculty, registrar staff, and finance staff.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={openCreateStudentDialog} size="sm" className="gap-2 bg-green-600 hover:bg-green-700">
            <Plus className="h-4 w-4" />
            Create Student Account
          </Button>
          <Button onClick={openCreateDialog} size="sm" className="gap-2">
            <Plus className="h-4 w-4" />
            Create Staff Account
          </Button>
        </div>
      </div>

      {notification && (
        <div className="rounded-xl border border-accent/20 bg-accent/10 p-4 text-sm text-accent">
          {notification}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { title: "Total Users", value: totals.total, icon: Users },
          { title: "Total Students", value: totals.student, icon: UserCheck },
          { title: "Total Faculty", value: totals.faculty, icon: Shield },
          { title: "Active Accounts", value: totals.active, icon: UserCheck },
        ].map((s, i) => (
          <motion.div key={s.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent"><s.icon className="h-4 w-4" /></div>
              <div><p className="text-xs text-muted-foreground">{s.title}</p><p className="font-heading text-lg font-bold text-foreground">{s.value}</p></div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, ID, or email..."
            className="w-full rounded-lg border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent" />
        </div>
        <div className="flex gap-1">
          {roles.map((r) => (
            <button key={r} onClick={() => setRoleFilter(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${roleFilter === r ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">User ID</th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Name</th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Email</th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Role</th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Created Date</th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{u.id}</td>
                <td className="px-4 py-3 font-medium text-foreground">{u.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">{u.role}</span></td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${u.status === "Active" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>{u.status}</span></td>
                <td className="px-4 py-3 text-muted-foreground">{u.createdAt}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {u.role === "Faculty" && (
                      <Button size="sm" variant="outline" className="gap-2 text-xs h-8" onClick={() => handleOpenAssignSubjects(u)}>
                        <BookPlus className="h-3.5 w-3.5" />
                        Assign Subjects
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => openEditDialog(u)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => resetPassword(u.id)}>
                      <Unlock className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleStatus(u.id)}>
                      {u.status === "Active" ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteUser(u.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No users found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create Student Account Dialog */}
      <Dialog open={createStudentDialogOpen} onOpenChange={setCreateStudentDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Student Account</DialogTitle>
            <DialogDescription>
              Create a new student account with auto-generated credentials. The student will receive a temporary password.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-1 sm:grid-cols-2 sm:gap-4">
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">First Name *</label>
                <input
                  title="First Name"
                  placeholder="Juan"
                  value={studentForm.firstName}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, firstName: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Last Name *</label>
                <input
                  title="Last Name"
                  placeholder="Dela Cruz"
                  value={studentForm.lastName}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, lastName: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>
            <div className="grid gap-1">
              <label className="text-xs font-medium text-muted-foreground">Middle Name (Optional)</label>
              <input
                title="Middle Name"
                placeholder="Santos"
                value={studentForm.middleName}
                onChange={(e) => setStudentForm((prev) => ({ ...prev, middleName: e.target.value }))}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div className="grid gap-1">
              <label className="text-xs font-medium text-muted-foreground">Email Address *</label>
              <input
                title="Email"
                type="email"
                placeholder="juan@example.com"
                value={studentForm.email}
                onChange={(e) => setStudentForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div className="grid gap-1 sm:grid-cols-2 sm:gap-4">
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Program *</label>
                <select
                  title="Program"
                  value={studentForm.program_code}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, program_code: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="">Select Program</option>
                  {COURSES.map((prog) => (
                    <option key={prog.code} value={prog.code}>
                      {prog.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Year Level *</label>
                <select
                  title="Year Level"
                  value={studentForm.year_level}
                  onChange={(e) => setStudentForm((prev) => ({ ...prev, year_level: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="">Select Year</option>
                  {yearLevels.map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground italic">* Required fields</p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              onClick={createStudentAccount}
              disabled={isLoading}
              className="gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Account
                </>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => setCreateStudentDialogOpen(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Enrolled Students Dialog */}
      <Dialog open={studentsDialogOpen} onOpenChange={setStudentsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-2">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent/10">
                <GraduationCap className="h-5 w-5 text-accent" />
              </div>
              <div>
                <DialogTitle>Enrolled Students</DialogTitle>
                <DialogDescription>
                  {selectedSubjectForStudents?.code}: {selectedSubjectForStudents?.title}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex flex-col m-0">
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {isLoadingStudents ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-accent" />
                  <p className="text-sm text-muted-foreground italic">Fetching student list...</p>
                </div>
              ) : enrolledStudents.length === 0 ? (
                <div className="rounded-xl border border-dashed p-16 text-center">
                  <div className="mx-auto h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                    <Users className="h-6 w-6 text-muted-foreground opacity-20" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-1">No students enrolled</h3>
                  <p className="text-sm text-muted-foreground max-w-[250px] mx-auto">
                    There are currently no students enrolled in this subject offering.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Student ID</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Name</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Program</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground text-center">Year</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {enrolledStudents.map((enrollment) => (
                        <tr key={enrollment.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs">{enrollment.studentId || enrollment.student_id}</td>
                          <td className="px-4 py-3 font-medium">{enrollment.studentName}</td>
                          <td className="px-4 py-3">{enrollment.studentProgramCode}</td>
                          <td className="px-4 py-3 text-center">{enrollment.studentYearLevel}</td>
                          <td className="px-4 py-3 text-center">
                            <Badge 
                              variant="outline" 
                              className={
                                enrollment.status === "enrolled" 
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }
                            >
                              {enrollment.status.charAt(0).toUpperCase() + enrollment.status.slice(1)}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="p-6 border-t mt-auto">
            <Button variant="outline" onClick={() => setStudentsDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credentials Display Dialog */}
      <AccountCredentialsDialog
        isOpen={showCredentials}
        credentials={credentials}
        onClose={() => setShowCredentials(false)}
      />

      {/* Assign Subjects Dialog */}
      <Dialog open={assignSubjectsDialogOpen} onOpenChange={(open) => {
        setAssignSubjectsDialogOpen(open);
        if (!open) {
          setSelectedSubjectIds([]);
          setSubjectSearch("");
        }
      }}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-2">
            <DialogTitle>Subject Management: {selectedFacultyForAssignment?.name}</DialogTitle>
            <DialogDescription>
              Manage assignments and view enrolled students for this faculty member.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="assign" className="flex-1 flex flex-col min-h-0">
            <TabsList className="mx-6 mb-2">
              <TabsTrigger value="assign" className="flex-1">Assign New Subjects</TabsTrigger>
              <TabsTrigger value="current" className="flex-1">
                Currently Assigned 
                <Badge variant="secondary" className="ml-2">{assignedSubjects.length}</Badge>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="assign" className="flex-1 flex flex-col overflow-hidden m-0 outline-none min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-4 min-h-0">
                {isLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-accent" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input 
                        placeholder="Search subjects to assign..." 
                        className="w-full rounded-lg border bg-card py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                        value={subjectSearch}
                        onChange={(e) => setSubjectSearch(e.target.value)}
                      />
                    </div>

                    <div className="space-y-6">
                      {subjectsBySemester.map((group) => (
                        <div key={group.semester} className="space-y-2">
                          <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 px-1">
                            {group.semester}
                          </h3>
                          <div className="rounded-lg border divide-y overflow-hidden bg-card/50">
                            {group.subjects.map((subject) => (
                              <div 
                                key={subject.id} 
                                className="flex items-center space-x-3 p-3 hover:bg-muted/30 transition-colors"
                              >
                                <Checkbox 
                                  id={`assign-${subject.id}`}
                                  checked={selectedSubjectIds.includes(subject.id)}
                                  onCheckedChange={() => toggleSubjectSelection(subject.id)}
                                />
                                <label 
                                  htmlFor={`assign-${subject.id}`}
                                  className="flex-1 cursor-pointer"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-sm">{subject.code}</span>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[10px] text-muted-foreground font-mono">{subject.units} Units</span>
                                      <span className="text-xs text-muted-foreground">{subject.program_code || "General"}</span>
                                    </div>
                                  </div>
                                  <div className="text-xs text-muted-foreground truncate">{subject.title}</div>
                                </label>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      
                      {availableSubjects.length > 0 && subjectsBySemester.length === 0 && (
                        <div className="p-12 text-center border border-dashed rounded-xl">
                          <Search className="mx-auto h-8 w-8 text-muted-foreground mb-3 opacity-20" />
                          <p className="text-sm text-muted-foreground">No subjects match your search.</p>
                        </div>
                      )}
                      
                      {availableSubjects.length === 0 && (
                        <div className="p-12 text-center border border-dashed rounded-xl">
                          <BookOpen className="mx-auto h-8 w-8 text-muted-foreground mb-3 opacity-20" />
                          <p className="text-sm text-muted-foreground">No subjects available for assignment.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter className="p-6 border-t mt-auto">
                <Button variant="outline" onClick={() => setAssignSubjectsDialogOpen(false)} disabled={isAssigning}>
                  Cancel
                </Button>
                <Button 
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    handleAssignSubjects();
                  }} 
                  disabled={isAssigning || selectedSubjectIds.length === 0}
                  className="min-w-[140px]"
                >
                  {isAssigning ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Assigning...
                    </>
                  ) : (
                    `Assign ${selectedSubjectIds.length} Subject${selectedSubjectIds.length !== 1 ? 's' : ''}`
                  )}
                </Button>
              </DialogFooter>
            </TabsContent>

            <TabsContent value="current" className="flex-1 flex flex-col overflow-hidden m-0 outline-none min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-4 min-h-0">
                <div className="space-y-6">
                  {assignedSubjects.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-12 text-center">
                      <BookOpen className="mx-auto h-8 w-8 text-muted-foreground mb-3 opacity-20" />
                      <p className="text-sm text-muted-foreground">No subjects currently assigned to this faculty.</p>
                    </div>
                  ) : (
                    assignedBySemester.map((group) => (
                      <div key={group.semester} className="space-y-3">
                        <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 px-1">
                          {group.semester}
                        </h3>
                        <div className="space-y-3">
                          {group.subjects.map((subject) => (
                            <div key={subject.id} className="rounded-lg border p-4 hover:bg-muted/30 transition-colors bg-card/50">
                              <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-foreground">{subject.code}</span>
                                    <Badge className="bg-accent/10 text-accent hover:bg-accent/20 border-none text-[10px]">
                                      {subject.units} Units
                                    </Badge>
                                  </div>
                                  <h4 className="text-sm font-medium leading-tight">{subject.title}</h4>
                                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                                    <div className="flex items-center gap-1">
                                      <span className="font-medium">Room:</span> {subject.room}
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <span className="font-medium">Schedule:</span> {subject.schedule}
                                    </div>
                                    {subject.academicYear && (
                                      <div className="flex items-center gap-1">
                                        <span className="font-medium">A.Y.:</span> {subject.academicYear}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-2">
                                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/50 border text-xs font-medium">
                                    <Users2 className="h-3.5 w-3.5" />
                                    {subject.enrollmentCount || 0} Enrolled
                                  </div>
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="text-accent hover:text-accent hover:bg-accent/5 h-8 gap-2"
                                    onClick={() => viewEnrolledStudents(subject)}
                                  >
                                    View Students
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <DialogFooter className="p-6 border-t mt-auto">
                <Button variant="outline" onClick={() => setAssignSubjectsDialogOpen(false)}>
                  Close
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Create Other User Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUser ? "Edit Staff Account" : "Create Staff Account"}</DialogTitle>
            <DialogDescription>
              {editingUser
                ? "Update account details and roles for this staff user."
                : "Create a new faculty, finance, registrar, or administrator account with temporary credentials."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-4 sm:grid-cols-3 sm:gap-4">
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">First Name *</label>
                <input
                  title="First Name"
                  value={form.firstName}
                  onChange={(e) => setForm((prev) => ({ ...prev, firstName: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Middle Name</label>
                <input
                  title="Middle Name"
                  value={form.middleName}
                  onChange={(e) => setForm((prev) => ({ ...prev, middleName: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Last Name *</label>
                <input
                  title="Last Name"
                  value={form.lastName}
                  onChange={(e) => setForm((prev) => ({ ...prev, lastName: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>
            <div className="grid gap-1">
              <label className="text-xs font-medium text-muted-foreground">Email Address</label>
              <input
                title="Email Address"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div className="grid gap-1 sm:grid-cols-2 sm:gap-4">
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Role</label>
                <select
                  title="Role"
                  value={form.role}
                  onChange={(e) => {
                    const selectedRole = e.target.value as StaffRole;
                    setForm((prev) => ({
                      ...prev,
                      role: selectedRole,
                      username: generateStaffUsername(selectedRole, users),
                      tempPassword: generateSecurePassword(),
                    }));
                  }}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {staffRoles.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <select
                  title="Status"
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as AdminUser["status"] }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
            {form.role === "Faculty" && (
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Department / Program *</label>
                <select
                  title="Department / Program"
                  value={form.program}
                  onChange={(e) => setForm((prev) => ({ ...prev, program: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="">Select a program</option>
                  {COURSES.map((prog) => (
                    <option key={prog.code} value={prog.name}>
                      {prog.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid gap-1 sm:grid-cols-2 sm:gap-4">
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Created Date</label>
                <input
                  title="Created Date"
                  value={form.createdAt}
                  onChange={(e) => setForm((prev) => ({ ...prev, createdAt: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Generated Username</label>
                <input
                  title="Username"
                  value={form.username}
                  readOnly
                  className="w-full rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                  placeholder="auto generated"
                />
              </div>
            </div>
            <div className="grid gap-1 sm:grid-cols-2 sm:gap-4">
              <div className="grid gap-1">
                <label className="text-xs font-medium text-muted-foreground">Temporary Password</label>
                <input
                  title="Temporary Password"
                  value={form.tempPassword}
                  readOnly
                  className="w-full rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
                  placeholder="auto generated"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button onClick={saveUser} className="gap-2">
              <Plus className="h-4 w-4" />
              {editingUser ? "Save Changes" : "Create Account"}
            </Button>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AccountCredentialsDialog
        isOpen={showCredentials}
        credentials={credentials}
        onClose={() => setShowCredentials(false)}
      />
    </div>
  );
}
