/**
 * Registration Wizard Component
 * Main component that orchestrates the multi-step registration process
 */
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RegistrationStep1 } from "@/components/RegistrationStep1";
import { RegistrationStep2 } from "@/components/RegistrationStep2";
import { RegistrationStep3 } from "@/components/RegistrationStep3";
import { RegistrationStep5 } from "@/components/RegistrationStep5";
import {
  WizardFormData,
  getDefaultFormData,
  loadWizardProgress,
  saveWizardProgress,
  clearWizardProgress,
  markStepAsCompleted,
  validateStep,
  getProgressPercentage,
  isRegistrationComplete,
  type RegistrationStep,
} from "@/lib/registration-wizard-store";
import { useAuth } from "@/lib/auth-context";
import { useNavigate } from "@tanstack/react-router";
import { updateStudentRegistration } from "@/lib/registrations-store";

interface RegistrationWizardProps {
  onSuccess?: () => void;
}

const STEP_TITLES: Record<RegistrationStep, string> = {
  1: "Personal Information",
  2: "Contact Information",
  3: "Academic Information",
  4: "Review & Submit",
};

export function RegistrationWizard({ onSuccess }: RegistrationWizardProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<WizardFormData>(getDefaultFormData());
  const [stepErrors, setStepErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load saved progress on mount. If saved progress belongs to a different
  // user (different email), clear it to avoid showing another user's
  // submitted/pending state when a different student logs in.
  useEffect(() => {
    const load = async () => {
      const saved = loadWizardProgress();

      if (saved && user?.email) {
        const savedEmail = (saved.email || "").trim().toLowerCase();
        const userEmail = (user.email || "").trim().toLowerCase();

        if (savedEmail && userEmail && savedEmail !== userEmail) {
          // Different user — clear stored progress and initialize with user info
          clearWizardProgress();
          setFormData({ ...getDefaultFormData(), email: userEmail, studentId: user.studentId ?? user.id });
        } else {
          // Same user or no saved email — restore saved progress
          setFormData(saved);
        }
      } else {
        // No saved progress — prefill email/studentId if available
        setFormData((prev) => ({
          ...prev,
          email: user?.email ?? prev.email,
          studentId: user?.studentId ?? user?.id ?? prev.studentId,
        }));
      }

      setIsLoading(false);
    };

    load();
  }, [user?.email, user?.studentId]);

  // Save progress whenever form data changes
  useEffect(() => {
    if (!isLoading) {
      saveWizardProgress(formData);
    }
  }, [formData, isLoading]);

  const progress = getProgressPercentage(formData);
  const currentStep = formData.currentStep;
  const stepComplete = formData.completedSteps.includes(currentStep);

  const handleStepChange = (newFormData: WizardFormData) => {
    setFormData(newFormData);
    setStepErrors([]);
    setSubmitError(null);
  };

  const handleNext = () => {
    const errors = validateStep(currentStep, formData);

    if (errors.length > 0) {
      setStepErrors(errors);
      return;
    }

    const updated = markStepAsCompleted(currentStep, formData);
    const nextStep = (currentStep + 1) as RegistrationStep;

    setFormData({
      ...updated,
      currentStep: nextStep,
    });

    setStepErrors([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    if (currentStep > 1) {
      const prevStep = (currentStep - 1) as RegistrationStep;
      setFormData((prev) => ({
        ...prev,
        currentStep: prevStep,
      }));
      setStepErrors([]);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSubmit = async () => {
    // Final validation
    const errors = validateStep(4, formData);
    if (errors.length > 0) {
      setStepErrors(errors);
      return;
    }

    // Ensure final step is marked completed so completion check passes
    const updatedForSubmit = markStepAsCompleted(formData.currentStep, formData);
    setFormData(updatedForSubmit);

    if (!isRegistrationComplete(updatedForSubmit)) {
      setStepErrors(["Please complete all steps before submitting"]);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (!user || user.role !== "student") {
        throw new Error("Only authenticated students can submit registration details.");
      }

      const registrationPayload = {
        firstName: formData.firstName.trim(),
        middleName: formData.middleName.trim() || undefined,
        lastName: formData.lastName.trim(),
        gender: formData.gender || undefined,
        dob: formData.dob || undefined,
        civilStatus: formData.civilStatus || undefined,
        nationality: formData.nationality || undefined,
        religion: undefined,
        program_code: formData.program,
        year_level: formData.yearLevel.match(/\d+/)?.[0] || "1",
        academicYear: formData.academicYear,
        semester: formData.semester,
        previousSchool: formData.previousSchool.trim() || undefined,
        contactNumber: formData.mobileNumber.trim(),
        address: formData.homeAddress.trim(),
        city: formData.city.trim() || undefined,
        province: formData.province.trim() || undefined,
        zip: formData.zipCode.trim() || undefined,
        guardianName: formData.parentName.trim(),
        guardianContact: formData.parentContact.trim(),
        guardianRelation: formData.parentRelationship,
        parentAddress: formData.homeAddress.trim(),
        // ensure backend marks this application as pending approval
        status: "pending",
        submittedAt: new Date().toISOString(),
      };

      await updateStudentRegistration(user.studentId ?? user.id, registrationPayload);

      // Clear saved progress after successful submission
      clearWizardProgress();

      // Mark registration as submitted
      setFormData((prev) => ({
        ...prev,
        registrationStatus: "pending_approval",
      }));

      // Call success callback if provided
      if (onSuccess) {
        onSuccess();
      }

      // After submission, log the user out and navigate to the application
      // status page so they can see the pending approval message.
      try {
        logout();
      } catch {
        // ignore
      }
      navigate({ to: "/registration-status" });
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to submit registration. Please try again.";
      setSubmitError(errorMessage);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="mt-2 text-sm text-muted-foreground">Loading registration form...</p>
        </div>
      </div>
    );
  }

  // Success state
  if (formData.registrationStatus === "pending_approval") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm"
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-foreground">
            Application Submitted Successfully!
          </h1>
          <p className="mt-4 text-sm text-muted-foreground">
            Thank you,{" "}
            <span className="font-medium text-foreground">{formData.firstName}</span>! Your
            registration application has been submitted and is currently under review by the
            Registrar's Office.
          </p>

          <div className="mt-6 space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-left">
            <h3 className="font-semibold text-blue-900">What to expect:</h3>
            <ul className="space-y-2 text-sm text-blue-800">
              <li>✓ Review within 3-5 business days</li>
              <li>✓ Email notification of approval status</li>
              <li>✓ Access to dashboard upon approval</li>
              <li>✓ Automatic subject assignment based on your program</li>
            </ul>
          </div>

          <p className="mt-6 text-xs text-muted-foreground">
            Application Status: <span className="font-semibold text-amber-600">Pending Approval</span>
          </p>

          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4" />
            <span>
              You'll receive a confirmation email at <strong>{formData.email}</strong>
            </span>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 px-4 py-10">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mx-auto w-full max-w-3xl"
      >
        {/* Header */}
        <div className="mb-8 text-center">
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg"
          >
            <GraduationCap className="h-7 w-7" />
          </motion.div>
          <h1 className="font-heading text-3xl font-bold text-foreground">
            Student Registration Wizard
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Complete all steps to submit your registration application
          </p>
        </div>

        {/* Progress Section */}
        <div className="mb-8 space-y-3 rounded-lg border border-border bg-card p-6">
          <div className="flex items-center justify-between">
            <div>
                    <p className="text-sm font-medium text-foreground">
                      Step {currentStep} of 4: {STEP_TITLES[currentStep]}
                    </p>
              <p className="text-xs text-muted-foreground">
                {Math.round(progress)}% complete
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-foreground">
                {formData.completedSteps.length} step(s) completed
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <Progress value={progress} className="h-2" />

          {/* Step Indicators */}
          <div className="flex gap-2">
            {(Object.keys(STEP_TITLES) as unknown as RegistrationStep[]).map((step) => (
              <div
                key={step}
                className={`flex-1 rounded-full py-2 text-center text-xs font-medium transition-all ${
                  step === currentStep
                    ? "bg-primary text-primary-foreground shadow-md"
                    : formData.completedSteps.includes(step)
                      ? "bg-success/10 text-success"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {step}
              </div>
            ))}
          </div>
        </div>

        {/* Error Alert */}
        {submitError && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}

        {/* Form Content */}
        <div className="rounded-lg border border-border bg-card p-8 shadow-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.3 }}
            >
              {currentStep === 1 && (
                <RegistrationStep1
                  data={formData}
                  onChange={handleStepChange}
                  errors={stepErrors}
                />
              )}
              {currentStep === 2 && (
                <RegistrationStep2
                  data={formData}
                  onChange={handleStepChange}
                  errors={stepErrors}
                />
              )}
              {currentStep === 3 && (
                <RegistrationStep3
                  data={formData}
                  onChange={handleStepChange}
                  errors={stepErrors}
                />
              )}
              {currentStep === 4 && (
                <RegistrationStep5
                  data={formData}
                  onChange={handleStepChange}
                  errors={stepErrors}
                  isSubmitting={isSubmitting}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation Buttons */}
        <div className="mt-8 flex gap-3">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={currentStep === 1 || isSubmitting}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>

          <div className="flex-1" />

          {currentStep < 4 ? (
            <Button
              onClick={handleNext}
              disabled={isSubmitting}
              className="gap-2"
            >
              Next
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !formData.documentsAcknowledged}
              className="gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Submit Application
                </>
              )}
            </Button>
          )}
        </div>

        {/* Save Reminder */}
        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-center">
          <p className="text-xs text-amber-800">
            💾 Your progress is automatically saved as you fill out each step
          </p>
        </div>
      </motion.div>
    </div>
  );
}
