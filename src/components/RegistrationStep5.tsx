/**
 * Step 5: Review & Submit Application
 * Displays a summary of all entered information for review
 */
import React from "react";
import { AlertCircle, CheckCircle2, FileText } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { WizardFormData } from "@/lib/registration-wizard-store";

interface Step5Props {
  data: WizardFormData;
  onChange: (data: WizardFormData) => void;
  errors: string[];
  isSubmitting?: boolean;
}

interface SummaryFieldProps {
  label: string;
  value: string | undefined;
}

function SummaryField({ label, value }: SummaryFieldProps) {
  return (
    <div className="flex gap-4 py-2">
      <span className="w-1/3 font-medium text-muted-foreground">{label}:</span>
      <span className="flex-1 text-foreground">{value || "—"}</span>
    </div>
  );
}

function SummarySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-foreground">{title}</h3>
      <div className="space-y-1 rounded-lg border border-border bg-muted/20 p-4">{children}</div>
    </div>
  );
}

export function RegistrationStep5({ data, onChange, errors, isSubmitting }: Step5Props) {
  const handleChange = <K extends keyof WizardFormData>(key: K, value: WizardFormData[K]) => {
    onChange({ ...data, [key]: value });
  };

  const formatDOB = (dob: string) => {
    if (!dob) return "";
    const date = new Date(dob);
    return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                  4
                </div>
                <h2 className="font-heading text-xl font-bold">Review Your Application</h2>
              </div>
        <p className="text-sm text-muted-foreground">
          Please review all the information you've provided. Make sure everything is accurate before submitting.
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

      {/* Application Summary */}
      <div className="space-y-6 rounded-lg border border-border bg-card p-6">
        {/* Personal Information Summary */}
        <SummarySection title="Personal Information">
          <SummaryField label="First Name" value={data.firstName} />
          <SummaryField label="Middle Name" value={data.middleName || "—"} />
          <SummaryField label="Last Name" value={data.lastName} />
          <SummaryField label="Gender" value={data.gender} />
          <SummaryField label="Date of Birth" value={formatDOB(data.dob)} />
          <SummaryField label="Civil Status" value={data.civilStatus} />
          <SummaryField label="Nationality" value={data.nationality} />
        </SummarySection>

        <Separator />

        {/* Contact Information Summary */}
        <SummarySection title="Contact Information">
          <SummaryField label="Email Address" value={data.email} />
          <SummaryField label="Mobile Number" value={data.mobileNumber} />
          <SummaryField label="Home Address" value={data.homeAddress} />
          <SummaryField label="City/Municipality" value={data.city} />
          <SummaryField label="Province" value={data.province} />
          <SummaryField label="ZIP Code" value={data.zipCode} />
          <div className="border-t pt-2">
            <p className="font-medium text-muted-foreground">Parent/Guardian Information:</p>
            <SummaryField label="Name" value={data.parentName} />
            <SummaryField label="Relationship" value={data.parentRelationship} />
            <SummaryField label="Contact Number" value={data.parentContact} />
          </div>
        </SummarySection>

        <Separator />

        {/* Academic Information Summary */}
        <SummarySection title="Academic Information">
          <SummaryField label="Program" value={data.program} />
          <SummaryField label="Year Level" value={data.yearLevel} />
          <SummaryField label="Semester" value={data.semester} />
          <SummaryField label="Academic Year" value={data.academicYear} />
          <SummaryField
            label="Previous School"
            value={data.previousSchool || "(Not provided)"}
          />
        </SummarySection>
      </div>

      {/* Certification */}
      <div className="space-y-4 rounded-lg border border-green-200 bg-green-50 p-4">
        <h3 className="font-semibold text-green-900">Certification:</h3>
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <Checkbox
              id="certify"
              checked={data.documentsAcknowledged}
              onCheckedChange={(checked) =>
                handleChange("documentsAcknowledged", checked === true)
              }
            />
            <Label
              htmlFor="certify"
              className="flex-1 cursor-pointer text-sm font-medium leading-relaxed text-green-900"
            >
              I certify that all information provided in this registration form is true and correct to the best of my
              knowledge. I understand that providing false information may result in rejection of my application and/or
              disciplinary action.
            </Label>
          </div>
          {data.documentsAcknowledged && (
            <div className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>Certification acknowledged</span>
            </div>
          )}
        </div>
      </div>

      {/* Important Notes */}
      <Alert>
        <FileText className="h-4 w-4" />
        <AlertDescription>
          <p className="font-medium">What happens next?</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li>
              • Your application will be reviewed by the Registrar's Office within 3-5 business days
            </li>
            <li>• You'll receive a notification via email about the approval status</li>
            <li>
              • Upon approval, you can proceed with enrollment and submit required documents
            </li>
              <li>• Your Student ID is assigned by the Administrator and is loaded from your account</li>
          </ul>
        </AlertDescription>
      </Alert>

      {/* Disclaimer */}
      <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        <p>
          By clicking Submit Application, you agree to the institution's terms and conditions and confirm that all
          information provided is accurate and complete. You also acknowledge receipt of a copy of the Student Code of
          Conduct.
        </p>
      </div>
    </div>
  );
}
