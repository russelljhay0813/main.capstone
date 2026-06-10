import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Copy, Printer, Mail, Check } from "lucide-react";
import { toast } from "sonner";

export interface AccountCredentials {
  success: boolean;
  role: string;
  username: string;
  tempPassword: string;
  email: string;
  fullName: string;
  studentId?: string;
  program_code?: string;
  year_level?: string;
  department?: string;
  message?: string;
}

interface AccountCredentialsDialogProps {
  isOpen: boolean;
  credentials: AccountCredentials | null;
  onClose: () => void;
}

export function AccountCredentialsDialog({
  isOpen,
  credentials,
  onClose,
}: AccountCredentialsDialogProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!credentials || !credentials.success) {
    return null;
  }

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    toast.success(`${fieldName} copied to clipboard`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const copyAllCredentials = () => {
    const details: string[] = [
      "Account Created Successfully",
      `Role: ${credentials.role}`,
      `Name: ${credentials.fullName}`,
      `Email: ${credentials.email}`,
    ];

    if (credentials.department) {
      details.push(`Department: ${credentials.department}`);
    }
    if (credentials.studentId) {
      details.push(`Student ID: ${credentials.studentId}`);
    }
    if (credentials.program_code) {
      details.push(`Program: ${credentials.program_code}`);
    }
    if (credentials.year_level) {
      details.push(`Year Level: ${credentials.year_level}`);
    }

    details.push(
      `Username: ${credentials.username}`,
      `Temporary Password: ${credentials.tempPassword}`,
      "",
      "IMPORTANT:",
      "1. Use the username and temporary password to log in.",
      "2. Change the temporary password on first login.",
      "3. Password must include uppercase, lowercase, numbers, and special characters.",
      "4. Keep these credentials secure.",
    );

    navigator.clipboard.writeText(details.join("\n"));
    toast.success("All credentials copied to clipboard");
  };

  const handlePrint = () => {
    const printContent = `
<!DOCTYPE html>
<html>
<head>
    <title>Account Credentials</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            max-width: 700px;
            margin: 20px auto;
            color: #333;
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #007bff;
            padding-bottom: 15px;
            margin-bottom: 20px;
        }
        .credentials-box {
            border: 1px solid #ddd;
            padding: 20px;
            margin: 15px 0;
            background-color: #f9f9f9;
            border-radius: 5px;
        }
        .field {
            margin: 10px 0;
            display: flex;
            justify-content: space-between;
        }
        .field-label {
            font-weight: bold;
            color: #555;
        }
        .field-value {
            font-family: monospace;
            color: #000;
        }
        .warning {
            background-color: #fff3cd;
            border: 1px solid #ffc107;
            color: #856404;
            padding: 10px;
            border-radius: 5px;
            margin-top: 15px;
            font-size: 12px;
        }
        .footer {
            text-align: center;
            margin-top: 30px;
            font-size: 12px;
            color: #999;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>BWEST College</h1>
        <h2>Account Credentials</h2>
        <p>Account Creation Confirmation</p>
    </div>

    <div class="credentials-box">
        <h3>Account Details</h3>
        <div class="field">
            <span class="field-label">Role:</span>
            <span class="field-value">${credentials.role}</span>
        </div>
        <div class="field">
            <span class="field-label">Name:</span>
            <span class="field-value">${credentials.fullName}</span>
        </div>
        <div class="field">
            <span class="field-label">Email:</span>
            <span class="field-value">${credentials.email}</span>
        </div>
        ${credentials.studentId ? `<div class="field"><span class="field-label">Student ID:</span><span class="field-value">${credentials.studentId}</span></div>` : ""}
        ${credentials.department ? `<div class="field"><span class="field-label">Department:</span><span class="field-value">${credentials.department}</span></div>` : ""}
        ${credentials.program_code ? `<div class="field"><span class="field-label">Program:</span><span class="field-value">${credentials.program_code}</span></div>` : ""}
        ${credentials.year_level ? `<div class="field"><span class="field-label">Year Level:</span><span class="field-value">${credentials.year_level}</span></div>` : ""}
    </div>

    <div class="credentials-box">
        <h3>Login Credentials</h3>
        <div class="field">
            <span class="field-label">Username:</span>
            <span class="field-value">${credentials.username}</span>
        </div>
        <div class="field">
            <span class="field-label">Temporary Password:</span>
            <span class="field-value">${credentials.tempPassword}</span>
        </div>
    </div>

    <div class="warning">
        <strong>⚠️ IMPORTANT INSTRUCTIONS:</strong>
        <ol style="margin: 10px 0; padding-left: 20px;">
            <li>Use your username and temporary password to log in.</li>
            <li>Change the temporary password on first login.</li>
            <li>Your new password must include uppercase, lowercase, numbers, and special characters.</li>
            <li>Keep these credentials secure and do not share them with anyone.</li>
        </ol>
    </div>

    <div class="footer">
        <p>Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</p>
        <p>BWEST College Administration</p>
    </div>
</body>
</html>
    `;

    const printWindow = window.open("", "", "width=800,height=600");
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const handleSendEmail = () => {
    const subject = encodeURIComponent("BWEST College - Your Account Credentials");
    const body = encodeURIComponent([
      `Dear ${credentials.fullName},`,
      "",
      "Your account has been created successfully. Here are your login credentials:",
      `Role: ${credentials.role}`,
      `Email: ${credentials.email}`,
      credentials.studentId ? `Student ID: ${credentials.studentId}` : `Department: ${credentials.department ?? "N/A"}`,
      `Username: ${credentials.username}`,
      `Temporary Password: ${credentials.tempPassword}`,
      "",
      "IMPORTANT:",
      "1. Use the username and temporary password to log in.",
      "2. Change the temporary password on first login.",
      "3. Your new password must be strong and unique.",
      "4. Keep these credentials secure.",
      "",
      "Best regards,",
      "BWEST College Administration",
    ].join("\n"));

    window.location.href = `mailto:${credentials.email}?subject=${subject}&body=${body}`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Check className="h-5 w-5 text-green-600" />
            Account Created Successfully
          </DialogTitle>
          <DialogDescription className="pt-2">
            The account has been created successfully. Below are the login credentials.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Card className="p-4 bg-blue-50 border-blue-200">
            <h3 className="font-semibold text-blue-900 mb-3">Account Details</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-blue-800">Role:</span>
                <span className="font-medium text-blue-900">{credentials.role}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-blue-800">Name:</span>
                <span className="font-medium text-blue-900">{credentials.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-blue-800">Email:</span>
                <span className="font-medium text-blue-900">{credentials.email}</span>
              </div>
              {credentials.studentId ? (
                <div className="flex justify-between">
                  <span className="text-blue-800">Student ID:</span>
                  <span className="font-medium text-blue-900">{credentials.studentId}</span>
                </div>
              ) : (
                credentials.department && (
                  <div className="flex justify-between">
                    <span className="text-blue-800">Department:</span>
                    <span className="font-medium text-blue-900">{credentials.department}</span>
                  </div>
                )
              )}
              {credentials.program_code && (
                <div className="flex justify-between">
                  <span className="text-blue-800">Program:</span>
                  <span className="font-medium text-blue-900">{credentials.program_code}</span>
                </div>
              )}
              {credentials.year_level && (
                <div className="flex justify-between">
                  <span className="text-blue-800">Year Level:</span>
                  <span className="font-medium text-blue-900">{credentials.year_level}</span>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-4 bg-green-50 border-green-200">
            <h3 className="font-semibold text-green-900 mb-3">Login Credentials</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between bg-white p-2 rounded border border-green-100">
                <div>
                  <p className="text-xs text-green-700">Username</p>
                  <p className="font-mono font-semibold text-green-900">{credentials.username}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(credentials.username, "Username")}
                  className="h-8 w-8 p-0"
                >
                  {copiedField === "Username" ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="flex items-center justify-between bg-white p-2 rounded border border-green-100">
                <div>
                  <p className="text-xs text-green-700">Temporary Password</p>
                  <p className="font-mono font-semibold text-green-900">{credentials.tempPassword}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(credentials.tempPassword, "Password")}
                  className="h-8 w-8 p-0"
                >
                  {copiedField === "Password" ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </Card>

          <Card className="p-3 bg-yellow-50 border-yellow-200">
            <p className="text-xs text-yellow-800">
              <strong>⚠️ IMPORTANT:</strong> The temporary password must be changed on first login. Passwords must include uppercase, lowercase, numbers, and special characters.
            </p>
          </Card>
        </div>

        <DialogFooter className="flex gap-2 flex-wrap pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={copyAllCredentials}
            className="gap-2"
          >
            <Copy className="h-4 w-4" />
            Copy All
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="gap-2"
          >
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSendEmail}
            className="gap-2"
          >
            <Mail className="h-4 w-4" />
            Send Email
          </Button>
          <Button onClick={onClose} className="ml-auto">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
