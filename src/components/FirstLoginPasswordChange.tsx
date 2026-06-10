import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface FirstLoginPasswordChangeProps {
  studentId: string;
  onPasswordChanged: () => void;
}

export function FirstLoginPasswordChange({ studentId, onPasswordChanged }: FirstLoginPasswordChangeProps) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  // Calculate password strength
  useEffect(() => {
    if (!newPassword) {
      setPasswordStrength(0);
      return;
    }

    let strength = 0;
    if (newPassword.length >= 8) strength++;
    if (/[A-Z]/.test(newPassword)) strength++;
    if (/[a-z]/.test(newPassword)) strength++;
    if (/[0-9]/.test(newPassword)) strength++;
    if (/[@#$%^&*!]/.test(newPassword)) strength++;

    setPasswordStrength(strength);
  }, [newPassword]);

  const validatePassword = () => {
    const errors = [];

    if (!currentPassword) {
      errors.push("Current password is required");
    }
    if (!newPassword) {
      errors.push("New password is required");
    }
    if (newPassword !== confirmPassword) {
      errors.push("Passwords do not match");
    }
    if (newPassword.length < 8) {
      errors.push("Password must be at least 8 characters");
    }
    if (!/[A-Z]/.test(newPassword)) {
      errors.push("Password must include uppercase letters");
    }
    if (!/[a-z]/.test(newPassword)) {
      errors.push("Password must include lowercase letters");
    }
    if (!/[0-9]/.test(newPassword)) {
      errors.push("Password must include numbers");
    }
    if (!/[@#$%^&*!]/.test(newPassword)) {
      errors.push("Password must include special characters (@#$%^&*!)");
    }

    return errors;
  };

  const handleChangePassword = async () => {
    const errors = validatePassword();

    if (errors.length > 0) {
      errors.forEach((error) => toast.error(error));
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL || "http://localhost:4000"}/api/students/change-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            studentId,
            currentPassword,
            newPassword,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to change password");
      }

      toast.success("Password changed successfully!");
      setIsOpen(false);
      onPasswordChanged();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to change password";
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const getPasswordStrengthColor = () => {
    if (passwordStrength <= 1) return "bg-destructive";
    if (passwordStrength <= 2) return "bg-yellow-500";
    if (passwordStrength <= 3) return "bg-blue-500";
    return "bg-green-600";
  };

  const getPasswordStrengthLabel = () => {
    if (passwordStrength <= 1) return "Weak";
    if (passwordStrength <= 2) return "Fair";
    if (passwordStrength <= 3) return "Good";
    return "Strong";
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-lg" closeButton={false}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            Password Change Required
          </DialogTitle>
          <DialogDescription>
            This is your first login. You must change your temporary password before continuing to your dashboard.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Important Notice */}
          <Card className="p-3 bg-amber-50 border-amber-200">
            <p className="text-sm text-amber-800">
              <strong>⚠️ IMPORTANT:</strong> Your new password must include uppercase letters, lowercase letters,
              numbers, and special characters.
            </p>
          </Card>

          {/* Current Password */}
          <div className="grid gap-1">
            <label className="text-sm font-medium text-foreground">Current Password *</label>
            <div className="relative">
              <input
                type={showCurrentPassword ? "text" : "password"}
                placeholder="Enter your temporary password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-lg border bg-background px-3 py-2 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="grid gap-1">
            <label className="text-sm font-medium text-foreground">New Password *</label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                placeholder="Create a strong new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-lg border bg-background px-3 py-2 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Password Strength Indicator */}
            {newPassword && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Password Strength:</span>
                  <span className={`font-medium ${getPasswordStrengthColor().replace("bg-", "text-")}`}>
                    {getPasswordStrengthLabel()}
                  </span>
                </div>
                <div className="flex gap-1 h-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-full ${
                        i < passwordStrength
                          ? getPasswordStrengthColor()
                          : "bg-muted"
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Password Requirements */}
            {newPassword && (
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <div className={newPassword.length >= 8 ? "text-green-600" : ""}>
                  {newPassword.length >= 8 ? "✓" : "•"} At least 8 characters
                </div>
                <div className={/[A-Z]/.test(newPassword) ? "text-green-600" : ""}>
                  {/[A-Z]/.test(newPassword) ? "✓" : "•"} Uppercase letters (A-Z)
                </div>
                <div className={/[a-z]/.test(newPassword) ? "text-green-600" : ""}>
                  {/[a-z]/.test(newPassword) ? "✓" : "•"} Lowercase letters (a-z)
                </div>
                <div className={/[0-9]/.test(newPassword) ? "text-green-600" : ""}>
                  {/[0-9]/.test(newPassword) ? "✓" : "•"} Numbers (0-9)
                </div>
                <div className={/[@#$%^&*!]/.test(newPassword) ? "text-green-600" : ""}>
                  {/[@#$%^&*!]/.test(newPassword) ? "✓" : "•"} Special characters (@#$%^&*!)
                </div>
              </div>
            )}
          </div>

          {/* Confirm Password */}
          <div className="grid gap-1">
            <label className="text-sm font-medium text-foreground">Confirm Password *</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-lg border bg-background px-3 py-2 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {newPassword && confirmPassword && (
              <p className={`text-xs mt-1 ${newPassword === confirmPassword ? "text-green-600" : "text-destructive"}`}>
                {newPassword === confirmPassword ? "✓ Passwords match" : "✗ Passwords do not match"}
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            onClick={handleChangePassword}
            disabled={isLoading || !currentPassword || !newPassword || !confirmPassword || newPassword !== confirmPassword}
            className="gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Changing Password...
              </>
            ) : (
              "Continue to Dashboard"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
