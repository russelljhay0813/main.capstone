import { createFileRoute } from "@tanstack/react-router";
import { FileText, TrendingUp, DollarSign } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/StatCard";
import { fetchAccounts, fetchGrades, fetchStudents } from "@/lib/api";

export const Route = createFileRoute("/dashboard/finance/reports")({
  component: FinanceReports,
});

function downloadFile(data: BlobPart, filename: string, type: string) {
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function formatCsvCell(value: unknown) {
  const cell = String(value ?? "");
  return `"${cell.replace(/"/g, '""')}"`;
}

function exportCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = [headers, ...rows].map((row) => row.map(formatCsvCell).join(",")).join("\r\n");
  downloadFile(csv, filename, "text/csv;charset=utf-8;");
}

function exportPdf(title: string, headers: string[], rows: string[][]) {
  const doc = new jsPDF({ unit: "pt" });
  const margin = 40;
  const lineHeight = 16;
  let y = 60;

  doc.setFontSize(18);
  doc.text(title, margin, y);
  y += 30;

  doc.setFontSize(11);
  doc.text(headers.join(" | "), margin, y);
  y += 20;

  rows.forEach((row) => {
    const line = row.join(" | ");
    if (y > 760) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += lineHeight;
  });

  doc.save(`${title.replace(/\s+/g, "-").toLowerCase()}.pdf`);
}

function FinanceReports() {
  const [students, setStudents] = useState<Awaited<ReturnType<typeof fetchStudents>>>([]);
  const [grades, setGrades] = useState<Awaited<ReturnType<typeof fetchGrades>>>([]);
  const [accounts, setAccounts] = useState<Awaited<ReturnType<typeof fetchAccounts>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      try {
        const [studentsData, gradesData, accountsData] = await Promise.all([
          fetchStudents(),
          fetchGrades(),
          fetchAccounts(),
        ]);

        if (!isMounted) return;
        setStudents(studentsData);
        setGrades(gradesData);
        setAccounts(accountsData);
      } catch {
        if (!isMounted) return;
        setStudents([]);
        setGrades([]);
        setAccounts([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  const studentsById = useMemo(
    () => new Map(students.map((student) => [student.id, `${student.firstName} ${student.lastName}`])),
    [students],
  );

  const enrollmentRows = useMemo(() => {
    if (students.length === 0) {
      return [["No data available", "N/A", "N/A"]];
    }

    return students.map((student) => [
      `${student.firstName} ${student.lastName}`,
      student.program_code,
      student.year_level,
    ]);
  }, [students]);

  const gradeRows = useMemo(() => {
    if (grades.length === 0) {
      return [["No data available", "N/A", "N/A", "N/A"]];
    }

    return grades.slice(0, 40).map((grade) => [
      studentsById.get(grade.studentId) ?? grade.studentId,
      grade.subjectId,
      String(grade.grade),
      grade.remarks ?? "",
    ]);
  }, [grades, studentsById]);

  const financeRows = useMemo(() => {
    if (accounts.length === 0) {
      return [["No data available", "N/A", "N/A", "N/A"]];
    }

    return accounts.map((account) => [
      account.name,
      account.program,
      new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(account.assessed),
      new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(account.balance),
    ]);
  }, [accounts]);

  const financialSummary = useMemo(() => {
    const totalRevenue = accounts.reduce((sum, account) => sum + account.paid, 0);
    const totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
    const avgGrade = grades.length ? grades.reduce((sum, grade) => sum + grade.grade, 0) / grades.length : 0;

    return {
      enrollmentCount: students.length,
      programCount: new Set(students.map((student) => student.program_code).filter(Boolean)).size,
      totalRevenue,
      totalBalance,
      averageGrade: avgGrade,
    };
  }, [students, grades, accounts]);

  const summaryCards = [
    {
      title: "Enrollment Records",
      value: String(financialSummary.enrollmentCount),
      icon: FileText,
      subtitle: `${financialSummary.programCount} programs`,
    },
    {
      title: "Average Grade",
      value: grades.length ? financialSummary.averageGrade.toFixed(2) : "N/A",
      icon: TrendingUp,
      subtitle: "Based on loaded grade entries",
    },
    {
      title: "Outstanding Balance",
      value: new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(financialSummary.totalBalance),
      icon: DollarSign,
      subtitle: "Current student balances",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Reports & Exports</h1>
        <p className="text-sm text-muted-foreground">
          Download enrollment reports, grade sheets, and financial summaries as PDF or Excel-ready CSV.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {summaryCards.map((card, index) => (
          <motion.div key={card.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.08 }}>
            <StatCard {...card} />
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-sm font-semibold text-card-foreground">Export Center</h2>
            <p className="text-sm text-muted-foreground">Quickly download completed reports for enrollment, grades, and finance.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => exportCsv("enrollment-report.csv", ["Student Name", "Program", "Year Level"], enrollmentRows)}
              disabled={loading}
            >
              Export Enrollment Excel
            </Button>
            <Button
              variant="outline"
              onClick={() => exportPdf("Enrollment Report", ["Student Name", "Program", "Year Level"], enrollmentRows)}
              disabled={loading}
            >
              Download Enrollment PDF
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-sm font-semibold text-card-foreground">Grade Sheet Export</h2>
              <p className="text-sm text-muted-foreground">Generate grade sheets for academic review or administrative records.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => exportCsv("grade-sheet.csv", ["Student", "Subject ID", "Grade", "Remarks"], gradeRows)}
                disabled={loading}
              >
                Export Grades Excel
              </Button>
              <Button
                variant="outline"
                onClick={() => exportPdf("Grade Sheet", ["Student", "Subject ID", "Grade", "Remarks"], gradeRows)}
                disabled={loading}
              >
                Download Grade PDF
              </Button>
            </div>
          </div>

          <div className="grid gap-3">
            {gradeRows.slice(0, 4).map((row, index) => (
              <div key={index} className="rounded-lg bg-muted/50 px-4 py-3">
                <div className="flex flex-col gap-1 text-sm text-foreground">
                  <span className="font-medium">{row[0]}</span>
                  <span className="text-muted-foreground">Subject: {row[1]} · Grade: {row[2]}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-sm font-semibold text-card-foreground">Financial Summary Export</h2>
              <p className="text-sm text-muted-foreground">Download current collections, revenue, and balance data in one file.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => exportCsv("financial-summary.csv", ["Student", "Program", "Assessed", "Balance"], financeRows)}
                disabled={loading}
              >
                Export Finance Excel
              </Button>
              <Button
                variant="outline"
                onClick={() => exportPdf("Financial Summary", ["Student", "Program", "Assessed", "Balance"], financeRows)}
                disabled={loading}
              >
                Download Finance PDF
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {accounts.slice(0, 3).map((account) => (
              <div key={account.id} className="rounded-lg bg-muted/50 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{account.name}</p>
                    <p className="text-xs text-muted-foreground">{account.program}</p>
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(account.balance)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {loading && (
        <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Loading report data…</div>
      )}
    </div>
  );
}
