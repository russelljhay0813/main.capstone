import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/registration-status")({
  component: RegistrationStatusPage,
});

function RegistrationStatusPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-foreground">Registration Submitted Successfully</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Your application has been submitted and is currently under review by the Registrar.
        </p>

        <p className="mt-4 text-sm text-muted-foreground">Status: <strong className="text-amber-600">Pending Approval</strong></p>

        <div className="mt-6">
          <Button onClick={() => navigate({ to: "/" })}>Return to Login</Button>
        </div>
      </div>
    </div>
  );
}
