/**
 * Step 2: Contact Information
 * Collects contact details and emergency information
 */
import React from "react";
import { AlertCircle, Phone } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { WizardFormData } from "@/lib/registration-wizard-store";

interface Step2Props {
  data: WizardFormData;
  onChange: (data: WizardFormData) => void;
  errors: string[];
}

const RELATIONSHIPS = ["Parent", "Guardian", "Relative", "Sibling", "Other"];

export function RegistrationStep2({ data, onChange, errors }: Step2Props) {
  const handleChange = <K extends keyof WizardFormData>(key: K, value: WizardFormData[K]) => {
    onChange({ ...data, [key]: value });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
            2
          </div>
          <h2 className="font-heading text-xl font-bold">Contact Information</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Please provide your contact details and parent/guardian information. Fields marked with * are required.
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

      <div className="space-y-6">
        {/* Your Contact Information */}
        <div className="space-y-4">
          <h3 className="font-semibold text-foreground">Your Contact Information</h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                placeholder="your.email@example.com"
                value={data.email}
                onChange={(e) => handleChange("email", e.target.value)}
                className={errors.some((e) => e.includes("Email")) ? "border-destructive" : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mobileNumber">Mobile Number *</Label>
              <Input
                id="mobileNumber"
                placeholder="+63 9XX XXX XXXX or (XX) XXXX-XXXX"
                value={data.mobileNumber}
                onChange={(e) => handleChange("mobileNumber", e.target.value)}
                className={errors.some((e) => e.includes("Mobile")) ? "border-destructive" : ""}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="homeAddress">Home Address *</Label>
            <Input
              id="homeAddress"
              placeholder="Street address"
              value={data.homeAddress}
              onChange={(e) => handleChange("homeAddress", e.target.value)}
              className={errors.some((e) => e.includes("Home Address")) ? "border-destructive" : ""}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="city">City/Municipality</Label>
              <Input
                id="city"
                placeholder="City/Municipality"
                value={data.city}
                onChange={(e) => handleChange("city", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="province">Province</Label>
              <Input
                id="province"
                placeholder="Province"
                value={data.province}
                onChange={(e) => handleChange("province", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="zipCode">ZIP Code</Label>
              <Input
                id="zipCode"
                placeholder="ZIP Code"
                value={data.zipCode}
                onChange={(e) => handleChange("zipCode", e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Parent/Guardian Information */}
        <div className="space-y-4 border-t pt-6">
          <h3 className="font-semibold text-foreground">Parent/Guardian Information</h3>

          <div className="space-y-2">
            <Label htmlFor="parentName">Parent/Guardian Name *</Label>
            <Input
              id="parentName"
              placeholder="Full name"
              value={data.parentName}
              onChange={(e) => handleChange("parentName", e.target.value)}
              className={errors.some((e) => e.includes("Parent/Guardian Name")) ? "border-destructive" : ""}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="parentRelationship">Relationship to Student *</Label>
              <select
                id="parentRelationship"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={data.parentRelationship}
                onChange={(e) => handleChange("parentRelationship", e.target.value)}
              >
                <option value="">Select relationship</option>
                {RELATIONSHIPS.map((rel) => (
                  <option key={rel} value={rel}>
                    {rel}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentContact">Parent/Guardian Contact Number *</Label>
              <Input
                id="parentContact"
                placeholder="+63 9XX XXX XXXX"
                value={data.parentContact}
                onChange={(e) => handleChange("parentContact", e.target.value)}
                className={errors.some((e) => e.includes("Parent/Guardian Contact")) ? "border-destructive" : ""}
              />
            </div>
          </div>
        </div>

        {/* Information Note */}
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm text-blue-900">
            ℹ️ The contact information will be used for official communication and emergency purposes.
          </p>
        </div>
      </div>
    </div>
  );
}
