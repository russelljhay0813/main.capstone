/**
 * Step 1: Personal Information
 * Collects basic student information
 */
import React, { useEffect } from "react";
import { AlertCircle, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { WizardFormData } from "@/lib/registration-wizard-store";

interface Step1Props {
  data: WizardFormData;
  onChange: (data: WizardFormData) => void;
  errors: string[];
}

const GENDERS = ["Male", "Female", "Prefer not to say"];
const CIVIL_STATUS = ["Single", "Married", "Widowed", "Separated"];

export function RegistrationStep1({ data, onChange, errors }: Step1Props) {
  const handleChange = <K extends keyof WizardFormData>(key: K, value: WizardFormData[K]) => {
    onChange({ ...data, [key]: value });
  };

  const { user } = useAuth();

  useEffect(() => {
    if (!data.studentId && user?.studentId) {
      handleChange("studentId", user.studentId);
    }
  }, [user]);

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
            1
          </div>
          <h2 className="font-heading text-xl font-bold">Personal Information</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Please provide your basic personal details. Fields marked with * are required.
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
        {/* Student ID - Read Only */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="studentId">Student ID *</Label>
            <Input
              id="studentId"
              value={data.studentId || user?.studentId || ""}
              disabled
              className="bg-muted/30"
            />
            <p className="text-xs text-muted-foreground">Assigned by the Administrator (read-only)</p>
          </div>
        </div>

        {/* Name Fields */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="firstName">First Name *</Label>
            <Input
              id="firstName"
              placeholder="Enter first name"
              value={data.firstName}
              onChange={(e) => handleChange("firstName", e.target.value)}
              className={errors.some((e) => e.includes("First Name")) ? "border-destructive" : ""}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="middleName">Middle Name</Label>
            <Input
              id="middleName"
              placeholder="Enter middle name"
              value={data.middleName}
              onChange={(e) => handleChange("middleName", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last Name *</Label>
            <Input
              id="lastName"
              placeholder="Enter last name"
              value={data.lastName}
              onChange={(e) => handleChange("lastName", e.target.value)}
              className={errors.some((e) => e.includes("Last Name")) ? "border-destructive" : ""}
            />
          </div>
        </div>

        {/* Gender and DOB */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="gender-select">Gender *</Label>
            <Select value={data.gender} onValueChange={(value) => handleChange("gender", value)}>
              <SelectTrigger id="gender-select" className={errors.some((e) => e.toLowerCase().includes("gender")) ? "border-destructive" : ""}>
                <SelectValue placeholder="Select Gender" />
              </SelectTrigger>
              <SelectContent>
                {GENDERS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.find((e) => e.toLowerCase().includes("gender")) && (
              <p className="text-xs text-destructive">{errors.find((e) => e.toLowerCase().includes("gender"))}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="dob">Date of Birth *</Label>
            <Input
              id="dob"
              type="date"
              value={data.dob}
              onChange={(e) => handleChange("dob", e.target.value)}
              max={today}
            />
          </div>
        </div>

        {/* Civil Status and Nationality */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="civil-select">Civil Status *</Label>
            <Select value={data.civilStatus} onValueChange={(value) => handleChange("civilStatus", value)}>
              <SelectTrigger id="civil-select" className={errors.some((e) => e.toLowerCase().includes("civil status")) ? "border-destructive" : ""}>
                <SelectValue placeholder="Select Civil Status" />
              </SelectTrigger>
              <SelectContent>
                {CIVIL_STATUS.map((cs) => (
                  <SelectItem key={cs} value={cs}>
                    {cs}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.find((e) => e.toLowerCase().includes("civil status")) && (
              <p className="text-xs text-destructive">
                {errors.find((e) => e.toLowerCase().includes("civil status"))}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="nationality">Nationality *</Label>
            <Input
              id="nationality"
              placeholder="e.g., Filipino"
              value={data.nationality}
              onChange={(e) => handleChange("nationality", e.target.value)}
            />
          </div>
        </div>

        {/* Information Note */}
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm text-blue-900">
            ℹ️ Make sure all information matches your official documents (birth certificate, passport, etc.).
          </p>
        </div>
      </div>
    </div>
  );
}
