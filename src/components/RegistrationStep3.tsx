/**
 * Step 3: Academic Information
 * Collects program and academic details
 */
import React from "react";
import { AlertCircle, BookOpen } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { WizardFormData } from "@/lib/registration-wizard-store";

interface Step3Props {
  data: WizardFormData;
  onChange: (data: WizardFormData) => void;
  errors: string[];
}

const PROGRAMS = [
  { code: "BSAIS", label: "BS in Accounting Information System (BSAIS)" },
  { code: "BSTM", label: "BS in Tourism Management (BSTM)" },
  { code: "BSPA", label: "BS in Public Administration (BSPA)" },
  { code: "BSENT", label: "BS in Entrepreneurship" },
  { code: "BSTLE", label: "BS in Technology and Livelihood Education (BSTLE)" },
];

const YEAR_LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
const SEMESTERS = ["1st Semester", "2nd Semester", "Summer"];

export function RegistrationStep3({ data, onChange, errors }: Step3Props) {
  const handleChange = <K extends keyof WizardFormData>(key: K, value: WizardFormData[K]) => {
    onChange({ ...data, [key]: value });
  };

  const currentYear = new Date().getFullYear();
  const academicYears = [
    `${currentYear}-${currentYear + 1}`,
    `${currentYear + 1}-${currentYear + 2}`,
    `${currentYear - 1}-${currentYear}`,
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
            3
          </div>
          <h2 className="font-heading text-xl font-bold">Academic Information</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Please provide your academic details. Fields marked with * are required.
        </p>
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-1">
              <p className="font-medium">Please fix the following errors:</p>
              <ul className="list-inside space-y-1 text-sm">
                {errors.map((error, i) => (
                  <li key={i}>• {error}</li>
                ))}
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-4">
        {/* Program Selection */}
        <div className="space-y-2">
          <Label htmlFor="program-select">Program/Course *</Label>
          <Select value={data.program} onValueChange={(value) => handleChange("program", value)}>
            <SelectTrigger id="program-select" className={errors.some((e) => e.toLowerCase().includes("program")) ? "border-destructive" : ""}>
              <SelectValue placeholder="Select your program" />
            </SelectTrigger>
            <SelectContent>
              {PROGRAMS.map((prog) => (
                <SelectItem key={prog.code} value={prog.code}>
                  {prog.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.some((e) => e.toLowerCase().includes("program")) && (
            <p className="text-xs text-destructive">Program is required</p>
          )}
        </div>

        {/* Year Level and Semester */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="year-select">Year Level *</Label>
            <Select value={data.yearLevel} onValueChange={(value) => handleChange("yearLevel", value)}>
              <SelectTrigger id="year-select" className={errors.some((e) => e.toLowerCase().includes("year level")) ? "border-destructive" : ""}>
                <SelectValue placeholder="Select year level" />
              </SelectTrigger>
              <SelectContent>
                {YEAR_LEVELS.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.some((e) => e.toLowerCase().includes("year level")) && (
              <p className="text-xs text-destructive">Year Level is required</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="semester-select">Semester *</Label>
            <Select value={data.semester} onValueChange={(value) => handleChange("semester", value)}>
              <SelectTrigger id="semester-select" className={errors.some((e) => e.toLowerCase().includes("semester")) ? "border-destructive" : ""}>
                <SelectValue placeholder="Select semester" />
              </SelectTrigger>
              <SelectContent>
                {SEMESTERS.map((sem) => (
                  <SelectItem key={sem} value={sem}>
                    {sem}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.some((e) => e.toLowerCase().includes("semester")) && (
              <p className="text-xs text-destructive">Semester is required</p>
            )}
          </div>
        </div>

        {/* Academic Year */}
        <div className="space-y-2">
          <Label htmlFor="academic-year-select">Academic Year</Label>
          <Select value={data.academicYear} onValueChange={(value) => handleChange("academicYear", value)}>
            <SelectTrigger id="academic-year-select">
              <SelectValue placeholder="Select academic year" />
            </SelectTrigger>
            <SelectContent>
              {academicYears.map((year) => (
                <SelectItem key={year} value={year}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Previous School (Optional) */}
        <div className="space-y-2 border-t pt-4">
          <Label htmlFor="previousSchool">Previous School/Senior High School (Optional)</Label>
          <Input
            id="previousSchool"
            placeholder="Name of school where you graduated"
            value={data.previousSchool}
            onChange={(e) => handleChange("previousSchool", e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            If you are a continuing or transferee student, provide your previous school name.
          </p>
        </div>

        {/* Information Note */}
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm text-blue-900">
            ℹ️ Based on your program and year level selection, subjects will be automatically assigned to your enrollment upon approval.
          </p>
        </div>
      </div>
    </div>
  );
}
