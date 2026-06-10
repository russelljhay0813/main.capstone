import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  FileText,
  Download,
  PrinterIcon,
  BookOpen,
  Users,
  Search,
  Filter,
  Calendar,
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

export const Route = createFileRoute("/dashboard/faculty/rosters")({
  component: FacultyRosters,
});

interface EnrolledStudent extends Enrollment {
  studentName: string;
  studentProgramCode: string;
  studentYearLevel: string;
  studentSemester: string;
}

function FacultyRosters() {
  const { user } = useAuth();
  const subjects = useAssignedSubjects();
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "id" | "enrollment">("name");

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
          status: "enrolled",
        });
        setEnrolledStudents(data as EnrolledStudent[]);
      } catch (error) {
        console.error("Error loading enrolled students:", error);
        toast.error("Failed to load roster data");
        setEnrolledStudents([]);
      } finally {
        setLoading(false);
      }
    };

    loadEnrolledStudents();
  }, [selectedSubject]);

  // Get current subject details
  const currentSubject = subjects.find((s) => s.id === selectedSubject);

  // Filter and sort students
  const filteredStudents = useMemo(() => {
    let filtered = enrolledStudents.filter((student) =>
      student.studentName
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      student.student_id?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    filtered.sort((a, b) => {
      switch (sortBy) {
        case "id":
          return (a.student_id || "").localeCompare(b.student_id || "");
        case "enrollment":
          return (b.enrolledAt || 0) - (a.enrolledAt || 0);
        case "name":
        default:
          return (a.studentName || "").localeCompare(b.studentName || "");
      }
    });

    return filtered;
  }, [enrolledStudents, searchQuery, sortBy]);

  // Generate CSV export
  const handleExportCSV = () => {
    if (filteredStudents.length === 0) {
      toast.error("No students to export");
      return;
    }

    const headers = [
      "No.",
      "Student ID",
      "Full Name",
      "Program",
      "Year Level",
      "Enrolled Date",
    ];
    const rows = filteredStudents.map((s, idx) => [
      idx + 1,
      s.student_id || "",
      s.studentName || "",
      s.studentProgramCode || "",
      s.studentYearLevel || "",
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
    a.download = `${currentSubject?.code || "roster"}-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Roster exported as CSV successfully");
  };

  // Generate and download Excel-like export (using CSV)
  const handleExportExcel = () => {
    if (filteredStudents.length === 0) {
      toast.error("No students to export");
      return;
    }

    // Create Excel-compatible TSV format
    const headers = [
      "No.",
      "Student ID",
      "Full Name",
      "Program",
      "Year Level",
      "Enrolled Date",
    ];

    const rows = filteredStudents.map((s, idx) => [
      idx + 1,
      s.student_id || "",
      s.studentName || "",
      s.studentProgramCode || "",
      s.studentYearLevel || "",
      new Date(s.enrolledAt || 0).toLocaleDateString(),
    ]);

    const tsv = [
      headers.join("\t"),
      ...rows.map((row) => row.join("\t")),
    ].join("\n");

    const blob = new Blob([tsv], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentSubject?.code || "roster"}-${new Date().toISOString().split("T")[0]}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Roster exported as Excel successfully");
  };

  // Handle print functionality
  const handlePrint = () => {
    if (filteredStudents.length === 0) {
      toast.error("No students to print");
      return;
    }

    const printWindow = window.open("", "", "height=600,width=800");
    if (printWindow) {
      const currentDate = new Date().toLocaleDateString();
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>${currentSubject?.code} - Class Roster</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { text-align: center; color: #333; margin-bottom: 10px; }
            .header-info { 
              display: flex; 
              justify-content: space-between; 
              margin-bottom: 20px;
              border-bottom: 2px solid #333;
              padding-bottom: 10px;
            }
            table { 
              width: 100%; 
              border-collapse: collapse;
              margin-top: 20px;
            }
            th { 
              background-color: #4b5563; 
              color: white; 
              padding: 10px;
              text-align: left;
              border: 1px solid #333;
            }
            td { 
              padding: 10px;
              border: 1px solid #ddd;
            }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .footer {
              margin-top: 30px;
              display: flex;
              justify-content: space-around;
            }
            .signature-line {
              border-top: 1px solid #333;
              width: 200px;
              text-align: center;
              margin-top: 50px;
            }
            @media print {
              body { margin: 0; }
            }
          </style>
        </head>
        <body>
          <h1>${currentSubject?.code} - ${currentSubject?.title}</h1>
          <div class="header-info">
            <div>
              <strong>Instructor:</strong> ${user?.name || "Faculty Member"}
            </div>
            <div>
              <strong>Date Printed:</strong> ${currentDate}
            </div>
            <div>
              <strong>Total Students:</strong> ${filteredStudents.length}
            </div>
          </div>
          
          <div>
            <strong>Schedule:</strong> ${currentSubject?.schedule || "TBA"} | 
            <strong>Room:</strong> ${currentSubject?.room || "TBA"} | 
            <strong>Units:</strong> ${currentSubject?.units || "N/A"}
          </div>

          <table>
            <thead>
              <tr>
                <th width="5%">No.</th>
                <th width="15%">Student ID</th>
                <th width="25%">Full Name</th>
                <th width="20%">Program</th>
                <th width="15%">Year Level</th>
                <th width="20%">Enrolled Date</th>
              </tr>
            </thead>
            <tbody>
              ${filteredStudents
                .map(
                  (s, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td>${s.student_id || ""}</td>
                  <td>${s.studentName || ""}</td>
                  <td>${s.studentProgramCode || ""}</td>
                  <td>${s.studentYearLevel || ""}</td>
                  <td>${new Date(s.enrolledAt || 0).toLocaleDateString()}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>

          <div class="footer">
            <div class="signature-line">Instructor Signature</div>
            <div class="signature-line">Department Head Signature</div>
            <div class="signature-line">Registrar Signature</div>
          </div>
        </body>
        </html>
      `;
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.print();
    }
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
          <FileText className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold">Class Rosters</h1>
        </div>
        <p className="text-gray-600">
          View official class rosters and export enrollment records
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
            Choose a subject to view its official roster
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
                  <div>
                    <p className="text-xs font-medium text-gray-600 uppercase">
                      Units
                    </p>
                    <p className="text-lg font-bold text-blue-900">
                      {currentSubject.units}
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
          {/* Controls Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Roster Controls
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
                  <Label htmlFor="sort">Sort By</Label>
                  <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
                    <SelectTrigger id="sort">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name">Full Name</SelectItem>
                      <SelectItem value="id">Student ID</SelectItem>
                      <SelectItem value="enrollment">Enrollment Date</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end gap-2">
                  <Button
                    onClick={handlePrint}
                    variant="outline"
                    className="flex-1"
                    disabled={filteredStudents.length === 0}
                  >
                    <PrinterIcon className="mr-2 h-4 w-4" />
                    Print
                  </Button>
                </div>
              </div>

              {/* Export Buttons */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  onClick={handleExportCSV}
                  variant="outline"
                  className="flex-1"
                  disabled={filteredStudents.length === 0}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Export as CSV
                </Button>
                <Button
                  onClick={handleExportExcel}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  disabled={filteredStudents.length === 0}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Export as Excel
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Roster Summary */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Total Enrolled</p>
                  <p className="text-3xl font-bold">{enrolledStudents.length}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    Currently Displayed
                  </p>
                  <p className="text-3xl font-bold text-blue-600">
                    {filteredStudents.length}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    Last Updated
                  </p>
                  <p className="text-lg font-bold">
                    {new Date().toLocaleDateString()}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Official Roster Table */}
          <Card>
            <CardHeader>
              <CardTitle>Official Class Roster</CardTitle>
              <CardDescription>
                {currentSubject?.code} - {currentSubject?.title}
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
                  <p className="text-gray-500">No students in roster</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50">
                        <TableHead className="w-12">No.</TableHead>
                        <TableHead>Student ID</TableHead>
                        <TableHead>Full Name</TableHead>
                        <TableHead>Program</TableHead>
                        <TableHead>Year Level</TableHead>
                        <TableHead>Enrolled Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.map((student, idx) => (
                        <motion.tr
                          key={student.id}
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          className="hover:bg-gray-50"
                        >
                          <TableCell className="font-medium">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="font-mono text-sm">
                            {student.student_id}
                          </TableCell>
                          <TableCell className="font-medium">
                            {student.studentName}
                          </TableCell>
                          <TableCell>{student.studentProgramCode}</TableCell>
                          <TableCell>{student.studentYearLevel}</TableCell>
                          <TableCell className="text-sm text-gray-600">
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
