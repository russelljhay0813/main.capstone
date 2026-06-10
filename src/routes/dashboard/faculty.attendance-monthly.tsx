import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Users,
  TrendingDown,
  AlertCircle,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useAssignedSubjects } from "@/lib/subjects-store";
import { fetchAllEnrollments, fetchAttendance, type Enrollment } from "@/lib/api";

export const Route = createFileRoute("/dashboard/faculty/attendance-monthly")({
  component: FacultyAttendanceMonthly,
});

interface EnrolledStudent extends Enrollment {
  studentName: string;
  studentProgramCode: string;
  studentYearLevel: string;
  studentSemester: string;
}

interface AttendanceRecord {
  date: string;
  status: "present" | "absent" | "late";
  studentId: string;
}

interface StudentAttendanceSummary {
  student: EnrolledStudent;
  presentDays: string[];
  absentDays: string[];
  lateDays: string[];
  attendanceRate: number;
}

function FacultyAttendanceMonthly() {
  const { user } = useAuth();
  const subjects = useAssignedSubjects();
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().substring(0, 7)
  );
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);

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
        toast.error("Failed to load attendance data");
        setEnrolledStudents([]);
      } finally {
        setLoading(false);
      }
    };

    loadEnrolledStudents();
  }, [selectedSubject]);

  // Get current subject details
  const currentSubject = subjects.find((s) => s.id === selectedSubject);

  // Parse selected month
  const [year, month] = selectedMonth.split("-").map(Number);
  const monthDate = new Date(year, month - 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthName = monthDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Generate calendar days
  const calendarDays = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const date = new Date(year, month - 1, day);
    return {
      day,
      dateStr,
      dayOfWeek: date.toLocaleDateString("en-US", { weekday: "short" }),
      isWeekend:
        date.getDay() === 0 || date.getDay() === 6,
      isPast: date < new Date(),
    };
  }), [daysInMonth, month, year]);

  useEffect(() => {
    if (!selectedSubject) {
      setAttendanceRecords([]);
      return;
    }

    const loadMonthlyAttendance = async () => {
      try {
        const schoolDays = calendarDays.filter((day) => !day.isWeekend);
        const dailyRecords = await Promise.all(
          schoolDays.map((day) =>
            fetchAttendance(selectedSubject, day.dateStr).catch(() => []),
          ),
        );
        setAttendanceRecords(dailyRecords.flat().map((record) => ({
          date: record.date,
          status: record.status,
          studentId: record.studentId,
        })));
      } catch (error) {
        console.error("Error loading monthly attendance:", error);
        setAttendanceRecords([]);
      }
    };

    loadMonthlyAttendance();
  }, [calendarDays, selectedSubject]);

  // Generate attendance summaries
  const attendanceSummaries: StudentAttendanceSummary[] = useMemo(() => {
    return enrolledStudents.map((student) => {
      const presentDays: string[] = [];
      const absentDays: string[] = [];
      const lateDays: string[] = [];

      attendanceRecords
        .filter((record) => record.studentId === student.student_id)
        .forEach((record) => {
          if (record.status === "present") {
            presentDays.push(record.date);
          } else if (record.status === "late") {
            lateDays.push(record.date);
          } else if (record.status === "absent") {
            absentDays.push(record.date);
          }
        });

      const recordedClassDays = calendarDays.filter((day) =>
        attendanceRecords.some(
          (record) => record.studentId === student.student_id && record.date === day.dateStr,
        ),
      );

      recordedClassDays.forEach((day) => {
        const hasRecord = attendanceRecords.some(
          (record) => record.studentId === student.student_id && record.date === day.dateStr,
        );
        if (!hasRecord) {
          absentDays.push(day.dateStr);
        }
      });

      const totalDays = presentDays.length + absentDays.length + lateDays.length;
      const attendanceRate =
        totalDays > 0
          ? ((presentDays.length + lateDays.length * 0.5) / totalDays) * 100
          : 0;

      return {
        student,
        presentDays,
        absentDays,
        lateDays,
        attendanceRate,
      };
    });
  }, [attendanceRecords, calendarDays, enrolledStudents]);

  // Calculate monthly statistics
  const monthlyStats = useMemo(() => {
    if (attendanceSummaries.length === 0) {
      return {
        avgAttendance: 0,
        highRisk: 0,
        perfect: 0,
        totalAbsences: 0,
      };
    }

    const avgAttendance =
      attendanceSummaries.reduce((sum, s) => sum + s.attendanceRate, 0) /
      attendanceSummaries.length;
    const highRisk = attendanceSummaries.filter(
      (s) => s.attendanceRate < 75
    ).length;
    const perfect = attendanceSummaries.filter(
      (s) => s.attendanceRate === 100
    ).length;
    const totalAbsences = attendanceSummaries.reduce(
      (sum, s) => sum + s.absentDays.length,
      0
    );

    return {
      avgAttendance,
      highRisk,
      perfect,
      totalAbsences,
    };
  }, [attendanceSummaries]);

  // Navigate months
  const handlePrevMonth = () => {
    const date = new Date(year, month - 2, 1);
    setSelectedMonth(date.toISOString().substring(0, 7));
  };

  const handleNextMonth = () => {
    const date = new Date(year, month, 1);
    setSelectedMonth(date.toISOString().substring(0, 7));
  };

  const handleExportAttendanceReport = () => {
    if (attendanceSummaries.length === 0) {
      toast.error("No attendance data to export");
      return;
    }

    const headers = [
      "Student ID",
      "Full Name",
      "Program",
      "Present Days",
      "Absent Days",
      "Late Days",
      "Attendance Rate",
    ];

    const rows = attendanceSummaries.map((s) => [
      s.student.student_id || "",
      s.student.studentName || "",
      s.student.studentProgramCode || "",
      s.presentDays.length,
      s.absentDays.length,
      s.lateDays.length,
      `${s.attendanceRate.toFixed(2)}%`,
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
    a.download = `${currentSubject?.code || "attendance"}-${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Attendance report exported successfully");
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
          <Calendar className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold">Monthly Attendance Monitor</h1>
        </div>
        <p className="text-gray-600">
          Monitor and analyze student attendance patterns by month
        </p>
      </div>

      {/* Subject and Month Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Select Subject & Month
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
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

            <div className="space-y-2">
              <Label htmlFor="month-select">Month</Label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger id="month-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => {
                    const d = new Date(year, i, 1);
                    const val = d.toISOString().substring(0, 7);
                    return (
                      <SelectItem key={val} value={val}>
                        {d.toLocaleDateString("en-US", {
                          month: "long",
                          year: "numeric",
                        })}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button
                onClick={handleExportAttendanceReport}
                className="w-full"
                disabled={attendanceSummaries.length === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                Export Report
              </Button>
            </div>
          </div>

          {currentSubject && (
            <motion.div
              className="rounded-lg bg-blue-50 p-4"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <p className="font-semibold text-blue-900">
                {currentSubject.code} - {currentSubject.title}
              </p>
              <p className="text-sm text-blue-700">
                Schedule: {currentSubject.schedule} | Room: {currentSubject.room}
              </p>
            </motion.div>
          )}
        </CardContent>
      </Card>

      {selectedSubject && (
        <>
          {/* Monthly Statistics */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    Avg Attendance
                  </p>
                  <p className="text-3xl font-bold text-green-600">
                    {monthlyStats.avgAttendance.toFixed(1)}%
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    Perfect Attendance
                  </p>
                  <p className="text-3xl font-bold text-blue-600">
                    {monthlyStats.perfect}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    High Risk (&lt;75%)
                  </p>
                  <p className="text-3xl font-bold text-orange-600">
                    {monthlyStats.highRisk}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    Total Absences
                  </p>
                  <p className="text-3xl font-bold text-red-600">
                    {monthlyStats.totalAbsences}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* High Risk Alert */}
          {monthlyStats.highRisk > 0 && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {monthlyStats.highRisk} student
                {monthlyStats.highRisk > 1 ? "s" : ""} {monthlyStats.highRisk > 1 ? "have" : "has"} attendance below 75%.
                Consider reaching out to them.
              </AlertDescription>
            </Alert>
          )}

          {/* Calendar View Header */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{monthName} Attendance Overview</CardTitle>
                  <CardDescription>
                    Click to view calendar dates for {currentSubject?.code}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handlePrevMonth}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleNextMonth}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Calendar Grid */}
              <div className="mb-6 overflow-x-auto">
                <div className="grid grid-cols-7 gap-2 min-w-max">
                  {/* Day headers */}
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <div
                      key={d}
                      className="w-16 py-2 text-center font-semibold text-gray-600"
                    >
                      {d}
                    </div>
                  ))}

                  {/* Calendar dates */}
                  {calendarDays.map((day) => (
                    <div
                      key={day.dateStr}
                      className={`w-16 rounded p-2 text-center text-sm font-medium transition-colors ${
                        day.isWeekend
                          ? "bg-gray-100 text-gray-500"
                          : day.isPast
                            ? "bg-blue-50 text-gray-900"
                            : "bg-gray-50 text-gray-400"
                      }`}
                    >
                      <div className="font-bold">{day.day}</div>
                      <div className="text-xs">{day.dayOfWeek}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-4 border-t pt-4">
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded bg-green-200"></div>
                  <span className="text-sm">Present</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded bg-yellow-200"></div>
                  <span className="text-sm">Late</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded bg-red-200"></div>
                  <span className="text-sm">Absent</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded bg-gray-100"></div>
                  <span className="text-sm">Weekend/Holiday</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Student Attendance Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Student Attendance Details
              </CardTitle>
              <CardDescription>
                Individual attendance rates for {monthName}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />
                </div>
              ) : attendanceSummaries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Users className="mb-4 h-12 w-12 text-gray-300" />
                  <p className="text-gray-500">No students to display</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student ID</TableHead>
                        <TableHead>Full Name</TableHead>
                        <TableHead className="text-center">Present</TableHead>
                        <TableHead className="text-center">Absent</TableHead>
                        <TableHead className="text-center">Late</TableHead>
                        <TableHead className="text-right">Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {attendanceSummaries.map((summary) => (
                        <motion.tr
                          key={summary.student.id}
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="hover:bg-gray-50"
                        >
                          <TableCell className="font-mono text-sm">
                            {summary.student.student_id}
                          </TableCell>
                          <TableCell className="font-medium">
                            {summary.student.studentName}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="bg-green-50">
                              {summary.presentDays.length}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="bg-red-50">
                              {summary.absentDays.length}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="bg-yellow-50">
                              {summary.lateDays.length}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="space-y-1">
                              <div className="text-sm font-bold">
                                {summary.attendanceRate.toFixed(1)}%
                              </div>
                              <Progress
                                value={summary.attendanceRate}
                                className="w-20"
                              />
                            </div>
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
