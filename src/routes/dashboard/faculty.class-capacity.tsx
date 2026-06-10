import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  Users,
  AlertTriangle,
  TrendingUp,
  Check,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth-context";
import { useAssignedSubjects, type Subject } from "@/lib/subjects-store";
import { fetchAllEnrollments, type Enrollment } from "@/lib/api";

export const Route = createFileRoute("/dashboard/faculty/class-capacity")({
  component: FacultyClassCapacity,
});

interface ClassCapacityInfo extends Subject {
  enrolledCount: number;
  capacity: number;
  capacityPercentage: number;
  remainingSlots: number;
  isAtCapacity: boolean;
  isNearCapacity: boolean;
}

function FacultyClassCapacity() {
  const { user } = useAuth();
  const subjects = useAssignedSubjects();
  const [classCapacityData, setClassCapacityData] = useState<ClassCapacityInfo[]>(
    []
  );
  const [loading, setLoading] = useState(false);

  const facultySubjects = subjects;

  // Load enrollment data for all faculty subjects
  useEffect(() => {
    const loadCapacityData = async () => {
      setLoading(true);
      try {
        const capacityInfo: ClassCapacityInfo[] = [];

        for (const subject of facultySubjects) {
          const enrollments = await fetchAllEnrollments({
            subjectId: subject.id,
            status: "enrolled",
          });

          const enrolledCount = enrollments.length;
          // Default capacity is 50 if not specified
          const capacity = (subject as any).capacity || 50;
          const capacityPercentage = (enrolledCount / capacity) * 100;
          const remainingSlots = Math.max(0, capacity - enrolledCount);
          const isAtCapacity = enrolledCount >= capacity;
          const isNearCapacity = capacityPercentage >= 80;

          capacityInfo.push({
            ...subject,
            enrolledCount,
            capacity,
            capacityPercentage,
            remainingSlots,
            isAtCapacity,
            isNearCapacity,
          });
        }

        setClassCapacityData(capacityInfo);
      } catch (error) {
        console.error("Error loading class capacity data:", error);
      } finally {
        setLoading(false);
      }
    };

    if (facultySubjects.length > 0) {
      loadCapacityData();
    } else {
      setClassCapacityData([]);
    }
  }, [facultySubjects]);

  // Calculate overall statistics
  const statistics = useMemo(() => {
    const totalCapacity = classCapacityData.reduce((sum, c) => sum + c.capacity, 0);
    const totalEnrolled = classCapacityData.reduce((sum, c) => sum + c.enrolledCount, 0);
    const avgCapacityUtilization =
      classCapacityData.length > 0
        ? classCapacityData.reduce((sum, c) => sum + c.capacityPercentage, 0) /
          classCapacityData.length
        : 0;
    const classesAtCapacity = classCapacityData.filter(
      (c) => c.isAtCapacity
    ).length;
    const classesNearCapacity = classCapacityData.filter(
      (c) => !c.isAtCapacity && c.isNearCapacity
    ).length;

    return {
      totalCapacity,
      totalEnrolled,
      avgCapacityUtilization,
      classesAtCapacity,
      classesNearCapacity,
    };
  }, [classCapacityData]);

  const getCapacityStatus = (capacityPercentage: number) => {
    if (capacityPercentage >= 100) {
      return { label: "At Capacity", color: "bg-red-100 text-red-800", icon: "🔴" };
    } else if (capacityPercentage >= 80) {
      return { label: "Near Capacity", color: "bg-orange-100 text-orange-800", icon: "🟠" };
    } else if (capacityPercentage >= 50) {
      return { label: "Good", color: "bg-yellow-100 text-yellow-800", icon: "🟡" };
    }
    return { label: "Available", color: "bg-green-100 text-green-800", icon: "🟢" };
  };

  if (loading && classCapacityData.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />
      </div>
    );
  }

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
          <BarChart3 className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold">Class Capacity Monitor</h1>
        </div>
        <p className="text-gray-600">
          Track enrollment capacity across your assigned classes
        </p>
      </div>

      {/* Overall Statistics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">Classes</p>
              <p className="text-3xl font-bold">
                {classCapacityData.length}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">Total Enrolled</p>
              <p className="text-3xl font-bold text-blue-600">
                {statistics.totalEnrolled}
              </p>
              <p className="text-xs text-gray-500">
                of {statistics.totalCapacity}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">Avg. Utilization</p>
              <p className="text-3xl font-bold">
                {statistics.avgCapacityUtilization.toFixed(0)}%
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">At Capacity</p>
              <p className="text-3xl font-bold text-red-600">
                {statistics.classesAtCapacity}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">Near Capacity</p>
              <p className="text-3xl font-bold text-orange-600">
                {statistics.classesNearCapacity}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alerts */}
      {statistics.classesAtCapacity > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {statistics.classesAtCapacity} class
            {statistics.classesAtCapacity > 1 ? "es" : ""} {statistics.classesAtCapacity > 1 ? "are" : "is"} at maximum capacity.
            Consider managing enrollment for these classes.
          </AlertDescription>
        </Alert>
      )}

      {statistics.classesNearCapacity > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {statistics.classesNearCapacity} class
            {statistics.classesNearCapacity > 1 ? "es" : ""} {statistics.classesNearCapacity > 1 ? "are" : "is"} near maximum capacity
            (80%+).
          </AlertDescription>
        </Alert>
      )}

      {classCapacityData.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 py-12">
          <BookOpen className="mb-4 h-12 w-12 text-gray-300" />
          <p className="text-gray-500">No classes assigned</p>
        </div>
      ) : (
        /* Class Capacity Cards */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {classCapacityData.map((classData) => {
            const status = getCapacityStatus(classData.capacityPercentage);
            return (
              <motion.div
                key={classData.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card className="hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <span>{classData.code}</span>
                          <Badge className={status.color}>{status.label}</Badge>
                        </CardTitle>
                        <CardDescription>{classData.title}</CardDescription>
                      </div>
                      <div className="text-2xl">{status.icon}</div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Class Details */}
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="font-medium text-gray-600">Schedule</p>
                        <p className="font-semibold">{classData.schedule}</p>
                      </div>
                      <div>
                        <p className="font-medium text-gray-600">Room</p>
                        <p className="font-semibold">{classData.room}</p>
                      </div>
                      <div>
                        <p className="font-medium text-gray-600">Units</p>
                        <p className="font-semibold">{classData.units}</p>
                      </div>
                      <div>
                        <p className="font-medium text-gray-600">Year Level</p>
                        <p className="font-semibold">{classData.yearLevel || "N/A"}</p>
                      </div>
                    </div>

                    {/* Capacity Progress */}
                    <div className="space-y-2 border-t pt-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-700">
                          Enrollment Capacity
                        </p>
                        <p className="text-sm font-bold text-gray-900">
                          {classData.enrolledCount}/{classData.capacity}
                        </p>
                      </div>
                      <Progress
                        value={Math.min(classData.capacityPercentage, 100)}
                        className="h-2"
                      />
                      <p className="text-xs text-gray-600">
                        {classData.capacityPercentage.toFixed(1)}% capacity used
                      </p>
                    </div>

                    {/* Remaining Slots */}
                    <div className="flex items-center gap-2 rounded-lg bg-blue-50 p-3">
                      <Users className="h-4 w-4 text-blue-600" />
                      <div>
                        <p className="text-xs font-medium text-blue-600">
                          Available Slots
                        </p>
                        <p className="text-lg font-bold text-blue-900">
                          {classData.remainingSlots}
                        </p>
                      </div>
                    </div>

                    {/* Status Indicators */}
                    <div className="flex gap-2">
                      {classData.isAtCapacity && (
                        <Badge
                          variant="destructive"
                          className="flex items-center gap-1"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          At Capacity
                        </Badge>
                      )}
                      {!classData.isAtCapacity && classData.enrolledCount > 0 && (
                        <Badge
                          variant="outline"
                          className="flex items-center gap-1"
                        >
                          <Check className="h-3 w-3" />
                          Accepting
                        </Badge>
                      )}
                      {classData.enrolledCount === 0 && (
                        <Badge
                          variant="outline"
                          className="flex items-center gap-1"
                        >
                          <TrendingUp className="h-3 w-3" />
                          Pending Enrollment
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
