import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle, CreditCard, DollarSign } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import {
  fetchAccounts,
  fetchClearances,
  fetchPayments,
  type Account,
  type ClearanceRecord,
  type PaymentRecord,
} from "@/lib/api";

export const Route = createFileRoute("/dashboard/finance/")({
  component: FinanceDashboard,
});

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(value);

function FinanceDashboard() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [clearances, setClearances] = useState<ClearanceRecord[]>([]);

  useEffect(() => {
    Promise.all([fetchAccounts(), fetchPayments(), fetchClearances()])
      .then(([accountRows, paymentRows, clearanceRows]) => {
        setAccounts(accountRows);
        setPayments(paymentRows);
        setClearances(clearanceRows);
      })
      .catch(() => {
        setAccounts([]);
        setPayments([]);
        setClearances([]);
      });
  }, []);

  const totals = useMemo(
    () => ({
      collected: accounts.reduce((sum, account) => sum + Number(account.paid || 0), 0),
      pending: accounts.reduce((sum, account) => sum + Number(account.balance || 0), 0),
      withBalance: accounts.filter((account) => Number(account.balance || 0) > 0).length,
      clearances: clearances.filter((clearance) => clearance.status === "issued").length,
    }),
    [accounts, clearances],
  );

  const collectionsByProgram = useMemo(() => {
    const grouped = new Map<string, { collected: number; assessed: number }>();
    accounts.forEach((account) => {
      const program = account.program || "Unassigned";
      const current = grouped.get(program) ?? { collected: 0, assessed: 0 };
      grouped.set(program, {
        collected: current.collected + Number(account.paid || 0),
        assessed: current.assessed + Number(account.assessed || 0),
      });
    });
    return Array.from(grouped.entries()).map(([program, values]) => ({
      program,
      ...values,
      pct: values.assessed > 0 ? Math.round((values.collected / values.assessed) * 100) : 0,
    }));
  }, [accounts]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Finance Dashboard</h1>
        <p className="text-sm text-muted-foreground">Financial overview and payment management</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: "Total Collected", value: formatCurrency(totals.collected), icon: DollarSign },
          { title: "Pending Payments", value: formatCurrency(totals.pending), icon: CreditCard },
          { title: "Accounts With Balance", value: totals.withBalance, icon: AlertTriangle },
          { title: "Clearances Issued", value: totals.clearances, icon: CheckCircle },
        ].map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Recent Transactions</h2>
          <div className="mt-4 space-y-3">
            {payments.slice(0, 5).map((payment) => (
              <div key={payment.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <div>
                  <span className="text-sm font-medium text-foreground">{payment.studentId}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {payment.description || payment.referenceNumber} - {payment.createdAt ? new Date(payment.createdAt).toLocaleString() : ""}
                  </span>
                </div>
                <span className="font-heading text-sm font-bold text-success">{formatCurrency(Number(payment.amount || 0))}</span>
              </div>
            ))}
            {payments.length === 0 && <p className="text-sm text-muted-foreground">No payment records found.</p>}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-heading text-sm font-semibold text-card-foreground">Collection by Program</h2>
          <div className="mt-4 space-y-3">
            {collectionsByProgram.map((item) => (
              <div key={item.program} className="rounded-lg bg-muted/50 px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{item.program}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatCurrency(item.collected)} / {formatCurrency(item.assessed)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-muted">
                  <div className="h-1.5 rounded-full bg-accent" style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
            {collectionsByProgram.length === 0 && <p className="text-sm text-muted-foreground">No account records found.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
