import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { CalendarDays, Clock, MapPin, Sparkles } from "lucide-react";
import { useEnrollments } from "@/lib/enrollments-store";
import { useAuth } from "@/lib/auth-context";
import { type Subject } from "@/lib/subjects-store";
import React from "react";

export const Route = createFileRoute("/dashboard/student/schedule")({
  component: StudentSchedule,
});

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DAY_KEYS: Record<string, (typeof DAYS)[number]> = {
  M: "Mon", MON: "Mon", MONDAY: "Mon",
  T: "Tue", TU: "Tue", TUE: "Tue", TUESDAY: "Tue",
  W: "Wed", WED: "Wed", WEDNESDAY: "Wed",
  TH: "Thu", THU: "Thu", THURSDAY: "Thu",
  F: "Fri", FRI: "Fri", FRIDAY: "Fri",
  S: "Sat", SAT: "Sat", SATURDAY: "Sat",
};

function parseDays(schedule: string): (typeof DAYS)[number][] {
  // Pulls day tokens from a free-form schedule like "MWF 8:00-9:30 AM"
  const head = schedule.split(/\s+/)[0]?.toUpperCase() ?? "";
  const found = new Set<(typeof DAYS)[number]>();
  // Try multi-letter tokens first (TH) then singles
  const tokens = head.replace(/[^A-Z]/g, "");
  let i = 0;
  while (i < tokens.length) {
    const two = tokens.slice(i, i + 2);
    if (DAY_KEYS[two]) {
      found.add(DAY_KEYS[two]);
      i += 2;
      continue;
    }
    const one = tokens[i];
    if (DAY_KEYS[one]) found.add(DAY_KEYS[one]);
    i += 1;
  }
  return DAYS.filter((d) => found.has(d));
}

function parseTime(schedule: string): string {
  const m = schedule.match(/\d{1,2}(:\d{2})?\s*(AM|PM)?\s*[-–]\s*\d{1,2}(:\d{2})?\s*(AM|PM)?/i);
  return m ? m[0] : schedule;
}

function StudentSchedule() {
  const { user } = useAuth();
  const enrollments = useEnrollments(user?.studentId ?? null);
  const subjects = enrollments.map((enrollment) => enrollment.subject).filter(Boolean) as Subject[];

  const byDay: Record<(typeof DAYS)[number], Subject[]> = {
    Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [],
  };
  subjects.forEach((s) => {
    const days = parseDays(s.schedule);
    if (days.length === 0) byDay.Mon.push(s);
    days.forEach((d) => byDay[d].push(s));
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Class Schedule</h1>
        <p className="text-sm text-muted-foreground">
          Weekly view of all subjects assigned by your instructors.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Total Classes</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{subjects.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Active Days</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">
            {DAYS.filter((d) => byDay[d].length > 0).length}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">Semester</p>
          <p className="mt-1 font-heading text-2xl font-bold text-accent">{user?.semester || "1st Sem"}</p>
        </div>
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex flex-col items-center gap-2 rounded-lg bg-muted/50 px-4 py-10 text-center">
            <Sparkles className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No classes scheduled yet. Subjects added by faculty will appear here automatically.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="px-6 py-4">Code</th>
                  <th className="px-6 py-4">Subjects</th>
                  <th className="px-6 py-4">Schedule</th>
                  <th className="px-6 py-4">Instructor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {DAYS.map((day) => (
                  <React.Fragment key={day}>
                    {byDay[day].length > 0 ? (
                      byDay[day].map((s, index) => (
                        <motion.tr
                          key={`${s.id}-${day}-${index}`}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <td className="px-6 py-4 font-heading font-bold text-foreground whitespace-nowrap">
                            {s.code}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span className="font-medium text-foreground">{s.title}</span>
                              <span className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                                <MapPin className="h-3 w-3" /> {s.room}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2 text-foreground font-medium">
                              <Clock className="h-3.5 w-3.5 text-accent/70" />
                              {parseTime(s.schedule)}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-muted-foreground">
                            {s.instructor || "TBA"}
                          </td>
                        </motion.tr>
                      ))
                    ) : null}
                  </React.Fragment>
                ))}
                {/* Fallback if no classes at all (though already handled above) */}
                {subjects.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-muted-foreground">
                      No classes scheduled for the current semester.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
