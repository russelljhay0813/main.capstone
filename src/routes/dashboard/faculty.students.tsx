import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Users,
  Search,
  BookOpen,
  Filter,
  Download,
  Mail,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useAssignedSubjects, type Subject } from "@/lib/subjects-store";
import { fetchAllEnrollments, type Enrollment } from "@/lib/api";

export const Route = createFileRoute("/dashboard/faculty/students")({
  component: FacultyStudents,
});

interface EnrolledStudent extends Enrollment {
  studentName: string;
  studentProgramCode: string;
  studentYearLevel: string;
  studentSemester: string;
}

function FacultyStudents() {
  const { user } = useAuth();
  const subjects = useAssignedSubjects();
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const facultySubjects = subjects;

  // Load enrolled students when subject changes
  useEffect(() => {
    if (!selectedSubject) {
      setEnrolledStudents([]);
      return;
    }

    const loadEnrolledStudents = async () => {
      setLoading(true);
      try {
        const data = await fetchAllEnrollments({
          subjectId: selectedSubject,
        });
        setEnrolledStudents(data as EnrolledStudent[]);
      } catch (error) {
        console.error("Error loading enrolled students:", error);
        toast.error("Failed to load enrolled students");
        setEnrolledStudents([]);
      } finally {
        setLoading(false);
      }
    };

    loadEnrolledStudents();
  }, [selectedSubject]);

  // Get current subject details
  const currentSubject = subjects.find((s) => s.id === selectedSubject);

  // Filter and search students
  const filteredStudents = useMemo(() => {
    return enrolledStudents.filter((student) => {
      const matchesSearch =
        student.studentName
          ?.toLowerCase()
          .includes(searchQuery.toLowerCase()) ||
        student.student_id?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "all" ||
        student.status?.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [enrolledStudents, searchQuery, statusFilter]);

  const getStatusColor = (status: string) => {
    const statusMap: Record<string, string> = {
      enrolled: "bg-green-100 text-green-800",
      dropped: "bg-red-100 text-red-800",
      completed: "bg-blue-100 text-blue-800",
      failed: "bg-orange-100 text-orange-800",
    };
    return statusMap[status?.toLowerCase()] || "bg-gray-100 text-gray-800";
  };

  const handleExportList = () => {
    if (filteredStudents.length === 0) {
      toast.error("No students to export");
      return;
    }

    const headers = [
      "Student ID",
      "Full Name",
      "Program",
      "Year Level",
      "Status",
      "Enrolled Date",
    ];
    const rows = filteredStudents.map((s) => [
      s.student_id || "",
      s.studentName || "",
      s.studentProgramCode || "",
      s.studentYearLevel || "",
      s.status || "",
      new Date(s.enrolledAt || 0).toLocaleDateString(),
    ]);

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentSubject?.code || "students"}-enrollment-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Student list exported successfully");
  };

  return (
    <motion.div
      className="min-h-screen space-y-6 p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Users className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold">Enrolled Students</h1>
        </div>
        <p className="text-gray-600">
          View and manage students enrolled in your assigned subjects
        </p>
      </div>

      {/* Subject Selection Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Select Subject
          </CardTitle>
          <CardDescription>
            Choose a subject to view enrolled students
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="subject-select">Subject</Label>
              <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                <SelectTrigger id="subject-select">
                  <SelectValue placeholder="Choose a subject..." />
                </SelectTrigger>
                <SelectContent>
                  {facultySubjects.length > 0 ? (
                    facultySubjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.id}>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{subject.code}</span>
                          <span className="text-sm text-gray-600">
                            {subject.title}
                          </span>
                        </div>
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>
                      No subjects assigned
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            {currentSubject && (
              <motion.div
                className="rounded-lg bg-blue-50 p-4"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <div>
                    <p className="text-xs font-medium text-gray-600 uppercase">
                      Code
                    </p>
                    <p className="text-lg font-bold text-blue-900">
                      {currentSubject.code}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-600 uppercase">
                      Units
                    </p>
                    <p className="text-lg font-bold text-blue-900">
                      {currentSubject.units}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-600 uppercase">
                      Schedule
                    </p>
                    <p className="text-lg font-bold text-blue-900">
                      {currentSubject.schedule}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-600 uppercase">
                      Room
                    </p>
                    <p className="text-lg font-bold text-blue-900">
                      {currentSubject.room}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </CardContent>
      </Card>

      {selectedSubject && (
        <>
          {/* Filters and Search */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Search & Filter
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="search">Search Students</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <Input
                      id="search"
                      placeholder="Search by name or ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status">Enrollment Status</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="enrolled">Enrolled</SelectItem>
                      <SelectItem value="dropped">Dropped</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button
                    onClick={handleExportList}
                    variant="outline"
                    className="w-full"
                    disabled={filteredStudents.length === 0}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Export List
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Students Statistics */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    Total Enrolled
                  </p>
                  <p className="text-3xl font-bold">
                    {enrolledStudents.filter((s) => s.status === "enrolled").length}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Dropped</p>
                  <p className="text-3xl font-bold text-red-600">
                    {enrolledStudents.filter((s) => s.status === "dropped").length}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Completed</p>
                  <p className="text-3xl font-bold text-green-600">
                    {enrolledStudents.filter((s) => s.status === "completed").length}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Failed</p>
                  <p className="text-3xl font-bold text-orange-600">
                    {enrolledStudents.filter((s) => s.status === "failed").length}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Students Table */}
          <Card>
            <CardHeader>
              <CardTitle>
                Enrolled Students (
                {filteredStudents.length}/{enrolledStudents.length})
              </CardTitle>
              <CardDescription>
                Complete list of students enrolled in{" "}
                {currentSubject?.code}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Users className="mb-4 h-12 w-12 text-gray-300" />
                  <p className="text-gray-500">No students found</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student ID</TableHead>
                        <TableHead>Full Name</TableHead>
                        <TableHead>Program</TableHead>
                        <TableHead>Year Level</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Enrolled Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.map((student) => (
                        <motion.tr
                          key={student.id}
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="hover:bg-gray-50"
                        >
                          <TableCell className="font-medium">
                            {student.student_id}
                          </TableCell>
                          <TableCell>{student.studentName}</TableCell>
                          <TableCell>{student.studentProgramCode}</TableCell>
                          <TableCell>{student.studentYearLevel}</TableCell>
                          <TableCell>
                            <Badge
                              className={`${getStatusColor(
                                student.status || ""
                              )}`}
                            >
                              {student.status?.charAt(0).toUpperCase() +
                                student.status?.slice(1)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {new Date(
                              student.enrolledAt || 0
                            ).toLocaleDateString()}
                          </TableCell>
                        </motion.tr>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </motion.div>
  );
}
