/**
 * Registration Wizard Route
 * Student wizard for authenticated student accounts.
 */
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { useEffect } from "react";
import { RegistrationWizard } from "@/components/RegistrationWizard";

export const Route = createFileRoute("/registration-wizard")({
  component: RegistrationWizardPage,
});

function RegistrationWizardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || user.role !== "student") {
      navigate({ to: "/" });
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <RegistrationWizard />
    </div>
  );
}
