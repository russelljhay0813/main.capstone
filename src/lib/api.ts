const API_BASE = import.meta.env.VITE_API_BASE ?? "";

function getStoredUserRole(): string | null {
  if (typeof window === "undefined") return null;
  const role = window.localStorage.getItem("bwest:role");
  return role;
}

function getStoredUserId(): string | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem("bwest:user");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { id?: string };
    return parsed.id ?? null;
  } catch {
    return null;
  }
}

async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const storedRole = getStoredUserRole();
  const storedUserId = getStoredUserId();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts.headers ?? {}),
  };
  if (storedRole) headers["X-User-Role"] = storedRole;
  if (storedUserId) headers["X-User-ID"] = storedUserId;

  const response = await fetch(`${API_BASE}${path}`, {
    headers,
    ...opts,
  });

  if (!response.ok) {
    let payload: { error?: string } | null = null;
    try {
      payload = await response.json();
    } catch {
      // ignore parse errors
    }
    throw new Error(payload?.error ?? response.statusText);
  }

  if (response.status === 204) {
    return undefined as unknown as T;
  }

  return response.json();
}

export interface SubjectPayload {
  code: string;
  title: string;
  units: number;
  schedule: string;
  room: string;
  instructor?: string;
  facultyId?: string | null;
  program_code?: string | null;
  year_level?: string | null;
  semester?: string | null;
  academicYear?: string | null;
  academic_year?: string | null;
  program?: string | null;
  yearLevel?: string | null;
}

export interface FacultyMember {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  department?: string | null;
  role?: string;
  status?: string;
}

export interface Program {
  code: string;
  name: string;
}

export interface SubjectQuery {
  program_code?: string;
  year_level?: string;
  semester?: string;
  academicYear?: string;
  academic_year?: string;
  studentId?: string;
  program?: string;
  yearLevel?: string;
}

export interface StudentRegistrationPayload {
  firstName: string;
  middleName?: string | null;
  suffix?: string | null;
  lastName: string;
  email: string;
  password: string;
  gender?: string | null;
  dob?: string | null;
  age?: number | null;
  civilStatus?: string | null;
  nationality?: string | null;
  religion?: string | null;
  educationLevel: "JHS" | "SHS" | "College";
  program_code: string;
  year_level: string;
  gradeLevel: string;
  strand: string;
  studentType?: string | null;
  academicYear?: string | null;
  semester?: string | null;
  section?: string | null;
  previousSchool?: string | null;
  lastGrade?: string | null;
  contactNumber: string;
  address: string;
  city?: string | null;
  province?: string | null;
  zip?: string | null;
  fatherName?: string | null;
  fatherOccupation?: string | null;
  fatherContact?: string | null;
  motherName?: string | null;
  motherOccupation?: string | null;
  motherContact?: string | null;
  guardianName?: string | null;
  guardianOccupation?: string | null;
  guardianContact?: string | null;
  guardianRelation?: string | null;
  parentName?: string | null;
  parentContact?: string | null;
  parentAddress?: string | null;
  emergencyName?: string | null;
  emergencyContact?: string | null;
  emergencyAddress?: string | null;
  emergencyRelation?: string | null;
}

import type { User } from "./auth-context";

export interface LoginPayload {
  email: string;
  password: string;
}

export async function loginUser(payload: LoginPayload) {
  return request<User>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface GradePayload {
  studentId: string;
  subjectId: string;
  grade: number;
  remarks?: string;
}

export interface GradeEntry {
  id: string;
  studentId: string;
  subjectId: string;
  grade: number;
  activityAverage?: number;
  quizAverage?: number;
  examAverage?: number;
  finalGrade?: number;
  remarks?: string | null;
  submittedAt: number;
  subjectCode?: string;
  subjectTitle?: string;
  studentFirstName?: string;
  studentLastName?: string;
}

export interface GradeComponentItem {
  id?: string;
  studentId: string;
  subjectId: string;
  facultyId?: string;
  label: string;
  score: number;
  recordedAt?: number;
  updatedAt?: number;
}

export interface GradeComponentsSummary {
  studentId: string;
  subjectId: string;
  activities: GradeComponentItem[];
  quizzes: GradeComponentItem[];
  exams: GradeComponentItem[];
  activityAverage: number;
  quizAverage: number;
  examAverage: number;
  finalGrade: number;
}

export interface GradeComponentsResponse {
  subjectId: string;
  students: GradeComponentsSummary[];
}

export interface AttendancePayload {
  studentId: string;
  subjectId: string;
  date: string;
  status: "present" | "absent" | "late";
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  subjectId: string;
  date: string;
  status: "present" | "absent" | "late";
  updatedAt: number;
}

export async function fetchAttendance(subjectId: string, date: string) {
  const query = new URLSearchParams({ subjectId, date });
  return request<AttendanceRecord[]>(`/api/attendance?${query.toString()}`);
}

export async function saveAttendance(attendance: AttendancePayload) {
  return request<AttendanceRecord>("/api/attendance", {
    method: "POST",
    body: JSON.stringify(attendance),
  });
}

function normalizeSubjectQuery(query?: SubjectQuery) {
  const programCode = query?.program_code ?? query?.program;
  const yearLevel = query?.year_level ?? query?.yearLevel;
  const academicYear = query?.academicYear ?? query?.academic_year;
  return {
    program_code: programCode,
    year_level: yearLevel,
    semester: query?.semester,
    academicYear,
    studentId: query?.studentId,
  };
}

function normalizeSubjectPayload(subject: SubjectPayload | Partial<SubjectPayload>) {
  return {
    ...subject,
    program_code: subject.program_code ?? subject.program,
    year_level: subject.year_level ?? subject.yearLevel,
    semester: subject.semester,
    academicYear: subject.academicYear ?? subject.academic_year,
  };
}

export async function fetchSubjects(query?: SubjectQuery) {
  const params = new URLSearchParams();
  const normalized = normalizeSubjectQuery(query);
  if (normalized.program_code) params.set("program_code", normalized.program_code);
  if (normalized.year_level) params.set("year_level", normalized.year_level);
  if (normalized.semester) params.set("semester", normalized.semester);
  if (normalized.academicYear) params.set("academicYear", normalized.academicYear);
  if (normalized.studentId) params.set("studentId", normalized.studentId);
  if (normalized.program) params.set("program_code", normalized.program);
  if (normalized.yearLevel) params.set("year_level", normalized.yearLevel);
  const queryString = params.toString() ? `?${params.toString()}` : "";
  return request<Subject[]>(`/api/subjects${queryString}`);
}

export async function fetchAssignedSubjects(facultyId: string) {
  const query = `?facultyId=${encodeURIComponent(facultyId)}`;
  return request<Subject[]>(`/api/faculty-assigned-subjects${query}`);
}

export async function fetchFaculty(status?: string) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  const query = params.toString() ? `?${params.toString()}` : "";
  return request<FacultyMember[]>(`/api/faculty${query}`);
}

export async function fetchPrograms() {
  return request<Program[]>("/api/programs");
}

export async function assignFacultyToSubject(subjectId: string, facultyId: string) {
  return request<unknown>("/api/faculty-assignments", {
    method: "POST",
    body: JSON.stringify({ subjectId, facultyId }),
  });
}

export async function createSubject(subject: SubjectPayload) {
  const payload = normalizeSubjectPayload(subject);
  delete (payload as any).program;
  delete (payload as any).yearLevel;
  return request<Subject>("/api/subjects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateSubjectApi(id: string, subject: Partial<SubjectPayload>) {
  const payload = normalizeSubjectPayload(subject);
  delete (payload as any).program;
  delete (payload as any).yearLevel;
  return request<Subject>(`/api/subjects/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteSubjectApi(id: string) {
  return request<void>(`/api/subjects/${id}`, {
    method: "DELETE",
  });
}

export async function fetchStudents(status?: string) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return request<StudentRegistration[]>(`/api/students${query}`);
}

export async function createStudent(student: StudentRegistrationPayload) {
  return request<StudentRegistration>("/api/students", {
    method: "POST",
    body: JSON.stringify(student),
  });
}

export async function updateStudent(studentId: string, patch: Partial<StudentRegistrationPayload & { status?: string; reviewedAt?: string; reviewNote?: string }>) {
  return request<StudentRegistration>(`/api/students/${encodeURIComponent(studentId)}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export async function fetchStudent(studentId: string) {
  return request<StudentRegistration>(`/api/students/${encodeURIComponent(studentId)}`);
}

export async function loginStudent(email: string, password: string) {
  return request<StudentRegistration>("/api/students/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchGrades(subjectId?: string, studentId?: string) {
  const params = new URLSearchParams();
  if (subjectId) params.set("subjectId", subjectId);
  if (studentId) params.set("studentId", studentId);
  const query = params.toString() ? `?${params.toString()}` : "";
  return request<GradeEntry[]>(`/api/grades${query}`);
}

export async function saveGrade(grade: GradePayload) {
  return request<GradeEntry>("/api/grades", {
    method: "POST",
    body: JSON.stringify(grade),
  });
}

export async function deleteGradeApi(studentId: string, subjectId: string) {
  return request<void>(`/api/grades?studentId=${encodeURIComponent(studentId)}&subjectId=${encodeURIComponent(subjectId)}`, {
    method: "DELETE",
  });
}

export async function fetchGradeComponents(subjectId: string, studentId?: string) {
  const params = new URLSearchParams({ subjectId });
  if (studentId) params.set("studentId", studentId);
  return request<GradeComponentsResponse>(`/api/grade-components?${params.toString()}`);
}

export async function saveGradeComponentsBatch(payload: {
  studentId: string;
  subjectId: string;
  activities?: Array<{ label: string; score: number }>;
  quizzes?: Array<{ label: string; score: number }>;
  exams?: Array<{ label: string; score: number }>;
}) {
  return request<GradeComponentsSummary>("/api/grade-components/batch", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface Account {
  id: string;
  name: string;
  program: string;
  year_level?: string | null;
  semester?: string | null;
  academicYear?: string | null;
  assessed: number;
  paid: number;
  balance: number;
}

export interface ClearanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  program: string;
  amountCleared: number;
  referenceNumber: string;
  issuedAt: string;
  issuedBy: string;
  semester: string;
  status: "issued" | "revoked";
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  studentId: string;
  amount: number;
  checkoutUrl: string;
  referenceNumber: string;
  status: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementCategory =
  | "general"
  | "academic"
  | "event"
  | "finance"
  | "urgent";

export type AnnouncementAudience =
  | "all"
  | "student"
  | "faculty"
  | "registrar"
  | "finance"
  | "admin";

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  pinned: boolean;
  authorName: string;
  authorRole: string;
  createdAt: number;
}

export async function fetchAnnouncements() {
  return request<Announcement[]>("/api/announcements");
}

export async function createAnnouncement(payload: Omit<Announcement, "id" | "createdAt">) {
  return request<Announcement>("/api/announcements", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAnnouncement(id: string, patch: Partial<Pick<Announcement, "pinned">>) {
  return request<Announcement>(`/api/announcements/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function deleteAnnouncementApi(id: string) {
  return request<void>(`/api/announcements/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export interface Enrollment {
  id: string;
  student_id: string;
  subject_id: string;
  status: string;
  semester?: string | null;
  school_year?: string | null;
  enrolledAt: number;
  subject: Subject;
  studentName?: string;
  studentProgramCode?: string;
  studentYearLevel?: string;
  studentSemester?: string;
  studentId?: string; // This is the studentId (e.g. 2026-00001)
}

export async function fetchEnrollments(studentId: string) {
  return request<Enrollment[]>(`/api/enrollments?studentId=${encodeURIComponent(studentId)}`);
}

export async function fetchAllEnrollments(query?: { status?: string; program_code?: string; year_level?: string; semester?: string; studentId?: string; subjectId?: string }) {
  const params = new URLSearchParams();
  if (query?.status) params.set("status", query.status);
  if (query?.program_code) params.set("program_code", query.program_code);
  if (query?.year_level) params.set("year_level", query.year_level);
  if (query?.semester) params.set("semester", query.semester);
  if (query?.studentId) params.set("studentId", query.studentId);
  if (query?.subjectId) params.set("subjectId", query.subjectId);
  const queryString = params.toString() ? `?${params.toString()}` : "";
  return request<Enrollment[]>(`/api/enrollments/all${queryString}`);
}

export async function createEnrollment(
  studentId: string,
  subjectId: string,
  semester?: string | null,
  school_year?: string | null,
) {
  return request<Enrollment>("/api/enrollments", {
    method: "POST",
    body: JSON.stringify({ studentId, subjectId, semester, school_year }),
  });
}

export async function assignCurriculumToStudent(studentId: string) {
  return request<Enrollment[]>("/api/enrollments/assign-curriculum", {
    method: "POST",
    body: JSON.stringify({ studentId }),
  });
}

export async function fetchAccounts(studentId?: string) {
  const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
  return request<Account[]>(`/api/accounts${query}`);
}
export async function fetchAccount(studentId: string) {
  return request<Account>(`/api/accounts/${encodeURIComponent(studentId)}`);
}
export async function payAccount(studentId: string) {
  return request<Account>(`/api/accounts/${encodeURIComponent(studentId)}/pay`, {
    method: "PUT",
  });
}

export async function fetchClearances(studentId?: string, semester?: string) {
  const params = new URLSearchParams();
  if (studentId) params.set("studentId", studentId);
  if (semester) params.set("semester", semester);
  const query = params.toString() ? `?${params.toString()}` : "";
  return request<ClearanceRecord[]>(`/api/clearances${query}`);
}

export async function issueClearance(studentId: string, issuedBy: string, semester: string) {
  return request<ClearanceRecord>("/api/clearances", {
    method: "POST",
    body: JSON.stringify({ studentId, issuedBy, semester }),
  });
}

export async function revokeClearance(id: string) {
  return request<ClearanceRecord>(`/api/clearances/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "revoked" }),
  });
}

export async function fetchPayments(studentId?: string) {
  const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
  return request<PaymentRecord[]>(`/api/payments${query}`);
}

export async function createPaymentRecord(payment: {
  studentId: string;
  amount: number;
  checkoutUrl: string;
  referenceNumber: string;
  status: string;
  description: string;
  createdAt: string;
}) {
  return request<PaymentRecord>("/api/payments", {
    method: "POST",
    body: JSON.stringify(payment),
  });
}

export async function updatePaymentStatus(paymentId: string, status: string) {
  return request<PaymentRecord>(`/api/payments/${encodeURIComponent(paymentId)}`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  role: "faculty" | "finance" | "registrar" | "admin" | string;
  status: string;
  department?: string | null;
  createdAt: string;
}

export async function fetchUsers(query?: { role?: string; status?: string }) {
  const params = new URLSearchParams();
  if (query?.role) params.set("role", query.role);
  if (query?.status) params.set("status", query.status);
  const queryString = params.toString() ? `?${params.toString()}` : "";
  return request<StaffUser[]>(`/api/users${queryString}`);
}

export interface DashboardSummary {
  totalStudents: number;
  totalFaculty: number;
  totalRegistrar: number;
  totalFinance: number;
  pendingApplications: number;
  approvedApplications: number;
  enrolledStudents: number;
  activeUsers: number;
  programEnrollments: Array<{ program: string; count: number }>;
}

export async function fetchDashboardSummary() {
  return request<DashboardSummary>("/api/stats/summary");
}

// ============ ROLE-BASED INTEGRATION API FUNCTIONS ============

export interface StudentDashboardData {
  student: {
    id: string;
    studentId: string;
    name: string;
    program: string;
    yearLevel: string;
    semester?: string;
    academicYear?: string;
    status: string;
  };
  enrolledSubjects: Array<{
    id: string;
    code: string;
    title: string;
    units: number;
    schedule: string;
    room: string;
    semester: string;
    academicYear: string;
    facultyName?: string;
    facultyEmail?: string;
    grade?: number;
    final_grade?: number;
  }>;
  account: {
    balance: number;
    assessed: number;
    paid: number;
  };
  recentPayments: PaymentRecord[];
}

export async function fetchStudentDashboard() {
  return request<StudentDashboardData>("/api/student/dashboard");
}

export interface StudentEligibility {
  isEligible: boolean;
  status: string;
  canAccessDashboard: boolean;
}

export async function checkStudentEligibility() {
  return request<StudentEligibility>("/api/student/eligibility");
}

export interface PendingApprovalStudent {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  program_code: string;
  year_level: string;
  status: string;
  submittedAt: string;
  reviewNote?: string;
}

export async function fetchPendingApprovals() {
  return request<PendingApprovalStudent[]>("/api/registrar/pending-approvals");
}

export interface ApproveStudentResult {
  success: boolean;
  message: string;
  subjectsAssigned: number;
}

export async function approveStudent(studentId: string, reviewNote?: string) {
  return request<ApproveStudentResult>("/api/registrar/approve-student", {
    method: "POST",
    body: JSON.stringify({ studentId, reviewNote }),
  });
}

export interface RejectStudentResult {
  success: boolean;
  message: string;
  status: string;
}

export async function rejectStudent(studentId: string, rejectionNote?: string) {
  return request<RejectStudentResult>("/api/registrar/reject-student", {
    method: "POST",
    body: JSON.stringify({ studentId, rejectionNote }),
  });
}

export interface AssignedSubjectForFaculty {
  id: string;
  code: string;
  title: string;
  units: number;
  program_code: string;
  year_level: string;
  semester: string;
  schedule: string;
  room: string;
  enrolledStudents: number;
}

export async function fetchFacultyAssignedSubjects() {
  return request<AssignedSubjectForFaculty[]>("/api/faculty/assigned-subjects");
}

export interface Subject {
  id: string;
  code: string;
  title: string;
  units: number;
  schedule: string;
  room: string;
  instructor: string;
  program_code?: string | null;
  year_level?: string | null;
  semester?: string | null;
  createdAt: number;
  enrollmentCount?: number;
}

export interface StudentRegistration {
  id: string;
  studentId: string;
  firstName: string;
  middleName?: string | null;
  suffix?: string | null;
  lastName: string;
  email: string;
  password: string;
  gender?: string | null;
  dob?: string | null;
  age?: number | null;
  civilStatus?: string | null;
  nationality?: string | null;
  religion?: string | null;
  educationLevel: "JHS" | "SHS" | "College";
  program_code: string;
  year_level: string;
  gradeLevel: string;
  strand: string;
  studentType?: string | null;
  academicYear?: string | null;
  semester?: string | null;
  section?: string | null;
  previousSchool?: string | null;
  lastGrade?: string | null;
  contactNumber: string;
  address: string;
  city?: string | null;
  province?: string | null;
  zip?: string | null;
  fatherName?: string | null;
  fatherOccupation?: string | null;
  fatherContact?: string | null;
  motherName?: string | null;
  motherOccupation?: string | null;
  motherContact?: string | null;
  guardianName?: string | null;
  guardianOccupation?: string | null;
  guardianContact?: string | null;
  guardianRelation?: string | null;
  parentName?: string | null;
  parentContact?: string | null;
  parentAddress?: string | null;
  emergencyName?: string | null;
  emergencyContact?: string | null;
  emergencyAddress?: string | null;
  emergencyRelation?: string | null;
  status: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface GradeEntry {
  id: string;
  studentId: string;
  subjectId: string;
  grade: number;
  remarks?: string;
  submittedAt: number;
}
