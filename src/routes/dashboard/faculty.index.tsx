import { createFileRoute } from "@tanstack/react-router";
import { StatCard } from "@/components/StatCard";
import { BookOpen, Users, Clock, CheckCircle, BarChart3, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";
import { useAssignedSubjects } from "@/lib/subjects-store";
import { useMemo, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fetchAllEnrollments } from "@/lib/api";

export const Route = createFileRoute("/dashboard/faculty/")({
  component: FacultyDashboard,
});

function FacultyDashboard() {
  const subjects = useAssignedSubjects();
  const [classCapacityInfo, setClassCapacityInfo] = useState<
    Array<{
      id: string;
      code: string;
      title: string;
      enrolledCount: number;
      capacity: number;
      isAtCapacity: boolean;
      isNearCapacity: boolean;
    }>
  >([]);

  // Load enrollment data for capacity monitoring
  useEffect(() => {
    const loadCapacityData = async () => {
      try {
        const capacityInfo: Array<{
          id: string;
          code: string;
          title: string;
          enrolledCount: number;
          capacity: number;
          isAtCapacity: boolean;
          isNearCapacity: boolean;
        }> = [];

        for (const subject of subjects) {
          const enrollments = await fetchAllEnrollments({
            subjectId: subject.id,
            status: "enrolled",
          });

          const enrolledCount = enrollments.length;
          const capacity = (subject as any).capacity || 50;
          const capacityPercentage = (enrolledCount / capacity) * 100;
          const isAtCapacity = enrolledCount >= capacity;
          const isNearCapacity = capacityPercentage >= 80;

          capacityInfo.push({
            id: subject.id,
            code: subject.code,
            title: subject.title,
            enrolledCount,
            capacity,
            isAtCapacity,
            isNearCapacity,
          });
        }

        setClassCapacityInfo(capacityInfo);
      } catch (error) {
        console.error("Error loading class capacity data:", error);
      }
    };

    if (subjects.length > 0) {
      loadCapacityData();
    }
  }, [subjects]);

  const totalUnits = useMemo(
    () => subjects.reduce((sum, s) => sum + s.units, 0),
    [subjects],
  );

  const capacityStats = useMemo(() => {
    const atCapacity = classCapacityInfo.filter((c) => c.isAtCapacity).length;
    const nearCapacity = classCapacityInfo.filter(
      (c) => !c.isAtCapacity && c.isNearCapacity
    ).length;
    return { atCapacity, nearCapacity };
  }, [classCapacityInfo]);

  const todayToken = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][new Date().getDay()];
  const todayAliases: Record<string, string[]> = {
    MON: ["M", "MW", "MWF", "MTH", "MON"],
    TUE: ["T", "TTH", "TF", "TUE"],
    WED: ["W", "MW", "MWF", "WF", "WED"],
    THU: ["TH", "TTH", "MTH", "THU"],
    FRI: ["F", "MWF", "TF", "WF", "FRI"],
    SAT: ["S", "SAT"],
    SUN: ["SUN"],
  };
  const aliases = todayAliases[todayToken] ?? [];

  const todayClasses = useMemo(
    () =>
      subjects.filter((s) => {
        const upper = s.schedule.toUpperCase();
        return aliases.some((a) => upper.includes(a));
      }),
    [subjects, aliases],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Faculty Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Manage your classes and academic responsibilities
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: "Active Classes",
            value: String(subjects.length),
            subtitle: "This semester",
            icon: BookOpen,
          },
          {
            title: "Total Units",
            value: String(totalUnits),
            subtitle: "Teaching load",
            icon: Clock,
          },
          {
            title: "Today's Classes",
            value: String(todayClasses.length),
            subtitle: todayToken,
            icon: CheckCircle,
          },
          {
            title: "At Capacity",
            value: String(capacityStats.atCapacity),
            subtitle: capacityStats.atCapacity > 0 ? "Needs attention" : "All good",
            icon: capacityStats.atCapacity > 0 ? AlertTriangle : Users,
          },
        ].map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      {/* Today's Schedule */}
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-heading text-sm font-semibold text-card-foreground">
          Today's Schedule
        </h2>
        {todayClasses.length === 0 ? (
          <p className="mt-4 rounded-lg bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
            No classes scheduled for today.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {todayClasses.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-4 rounded-lg bg-muted/50 px-4 py-3"
              >
                <div className="flex-1">
                  <span className="font-heading text-sm font-bold text-foreground">{s.code}</span>
                  <span className="ml-2 text-sm text-foreground">{s.title}</span>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {s.schedule} · {s.room} · {s.units} units
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Class Capacity Status */}
      {(capacityStats.atCapacity > 0 || capacityStats.nearCapacity > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="border-orange-200 bg-orange-50 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-orange-600 shrink-0" />
              <div className="flex-1">
                <h3 className="font-heading text-sm font-semibold text-orange-900">
                  Class Capacity Alert
                </h3>
                <p className="mt-1 text-sm text-orange-800">
                  {capacityStats.atCapacity > 0 && (
                    <>
                      <strong>{capacityStats.atCapacity}</strong> class
                      {capacityStats.atCapacity > 1 ? "es" : ""} {capacityStats.atCapacity > 1 ? "are" : "is"} at maximum capacity
                      {capacityStats.nearCapacity > 0 && ", and "}
                    </>
                  )}
                  {capacityStats.nearCapacity > 0 && (
                    <>
                      <strong>{capacityStats.nearCapacity}</strong> class
                      {capacityStats.nearCapacity > 1 ? "es" : ""} {capacityStats.nearCapacity > 1 ? "are" : "is"} near capacity (80%+)
                    </>
                  )}
                  .
                </p>
                <div className="mt-2 flex gap-2">
                  <Link to="/dashboard/faculty/class-capacity" className="text-sm">
                    <button className="rounded bg-orange-600 px-3 py-1 text-xs font-semibold text-white hover:bg-orange-700">
                      View Capacity Monitor
                    </button>
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* All Subjects */}
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-heading text-sm font-semibold text-card-foreground">
          All Assigned Subjects ({subjects.length})
        </h2>
        {subjects.length === 0 ? (
          <p className="mt-4 rounded-lg bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
            No subjects assigned yet. Please contact the Registrar to assign your classes.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="pb-2 pr-4">Code</th>
                  <th className="pb-2 pr-4">Subject</th>
                  <th className="pb-2 pr-4">Units</th>
                  <th className="pb-2 pr-4">Schedule</th>
                  <th className="pb-2">Room</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((s) => (
                  <tr key={s.id} className="border-b border-border/50">
                    <td className="py-2 pr-4 font-heading font-bold text-foreground">{s.code}</td>
                    <td className="py-2 pr-4 text-foreground">{s.title}</td>
                    <td className="py-2 pr-4 text-muted-foreground">{s.units}</td>
                    <td className="py-2 pr-4 text-muted-foreground">{s.schedule}</td>
                    <td className="py-2 text-muted-foreground">{s.room}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
