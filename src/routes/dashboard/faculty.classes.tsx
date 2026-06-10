import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { BookOpen } from "lucide-react";
import { useAssignedSubjects } from "@/lib/subjects-store";

export const Route = createFileRoute("/dashboard/faculty/classes")({
  component: FacultyClasses,
});

function FacultyClasses() {
  const subjects = useAssignedSubjects();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Assigned Subjects</h1>
        <p className="text-sm text-muted-foreground">
          View the subjects assigned to you by the Registrar. Subject creation, editing, and deletion are restricted to the Registrar.
        </p>
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <BookOpen className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No assigned subjects yet. Please contact the Registrar to assign your classes.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {subjects.map((subject) => (
            <motion.div
              key={subject.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border bg-card p-5 shadow-sm"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">{subject.code}</p>
                  <h2 className="text-lg font-bold text-foreground">{subject.title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{subject.units} units</span>
                  <span>{subject.schedule}</span>
                  <span>{subject.room}</span>
                </div>
              </div>
              <div className="mt-3 text-sm text-muted-foreground">
                Instructor: {subject.instructor ?? "TBA"}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
