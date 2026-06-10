/**
 * Registration Status Guard Component
 * Displays an alert if student registration is incomplete
 */
import React, { useEffect, useState } from "react";
import { AlertCircle, Clock, XCircle, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import {
  checkStudentRegistrationStatus,
  type StudentRegistration,
} from "@/lib/registration-status-checker";

interface RegistrationStatusGuardProps {
  children: React.ReactNode;
}

export function RegistrationStatusGuard({ children }: RegistrationStatusGuardProps) {
  const { user } = useAuth();
  const [status, setStatus] = useState<StudentRegistration | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkStatus = async () => {
      if (!user?.email) {
        setIsLoading(false);
        return;
      }

      try {
        const reg = await checkStudentRegistrationStatus(user.email);
        setStatus(reg);
      } catch {
        setStatus(null);
      } finally {
        setIsLoading(false);
      }
    };

    checkStatus();
  }, [user?.email]);

  if (!user || user.role !== "student" || isLoading) {
    return <>{children}</>;
  }

  // Show alert if registration is not approved
  if (status && status.status !== "approved") {
    return (
      <div className="space-y-4">
        {status.status === "pending" && (
          <Alert>
            <Clock className="h-4 w-4" />
            <AlertDescription>
              <p className="font-medium">Your registration is pending approval.</p>
              <p className="mt-1 text-sm">
                Your application is under review by the Registrar's Office. You'll be able to access
                the full dashboard once your registration is approved. This typically takes 3-5
                business days.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Status: <strong>Pending</strong>
              </p>
            </AlertDescription>
          </Alert>
        )}

        {status.status === "rejected" && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>
              <p className="font-medium">Your registration application was rejected.</p>
              {status.reviewNote && (
                <p className="mt-1 text-sm">
                  <strong>Reason:</strong> {status.reviewNote}
                </p>
              )}
              <p className="mt-2 text-sm">
                You can submit a new registration application after reviewing the feedback.
              </p>
              <Button variant="outline" size="sm" className="mt-3">
                Start New Application
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Still show dashboard but with limited functionality */}
        <div className="opacity-50 pointer-events-none">{children}</div>
      </div>
    );
  }

  // Registration is approved or user is in demo mode
  return <>{children}</>;
}

/**
 * Registration Status Card
 * Shows current registration status
 */
export function RegistrationStatusCard() {
  const { user } = useAuth();
  const [status, setStatus] = useState<StudentRegistration | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkStatus = async () => {
      if (!user?.email) {
        setIsLoading(false);
        return;
      }

      try {
        const reg = await checkStudentRegistrationStatus(user.email);
        setStatus(reg);
      } catch {
        setStatus(null);
      } finally {
        setIsLoading(false);
      }
    };

    checkStatus();
  }, [user?.email]);

  if (!status || isLoading || user?.role !== "student") {
    return null;
  }

  const statusConfig = {
    pending: {
      icon: Clock,
      label: "Pending Approval",
      color: "text-warning",
      bg: "bg-warning/10",
      description: "Your application is under review",
    },
    approved: {
      icon: CheckCircle2,
      label: "Approved",
      color: "text-success",
      bg: "bg-success/10",
      description: "Your registration is complete",
    },
    rejected: {
      icon: XCircle,
      label: "Rejected",
      color: "text-destructive",
      bg: "bg-destructive/10",
      description: "Your application needs revision",
    },
  };

  const config = statusConfig[status.status as keyof typeof statusConfig];
  const Icon = config.icon;

  return (
    <div className={`rounded-lg border ${config.bg} p-4`}>
      <div className="flex items-center gap-3">
        <div className={`flex h-8 w-8 items-center justify-center rounded-full ${config.bg}`}>
          <Icon className={`h-4 w-4 ${config.color}`} />
        </div>
        <div>
          <p className={`font-medium ${config.color}`}>{config.label}</p>
          <p className="text-xs text-muted-foreground">{config.description}</p>
        </div>
      </div>
    </div>
  );
}
