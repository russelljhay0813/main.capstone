import { createFileRoute } from "@tanstack/react-router";
import { CreditCard, Search, CheckCircle, Clock, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";

export const Route = createFileRoute("/dashboard/finance/payments")({
  component: FinancePayments,
});

interface Payment {
  id: string;
  studentId: string;
  amount: number;
  referenceNumber: string;
  status: string;
  createdAt: string;
  description?: string;
}

function FinancePayments() {
  const [search, setSearch] = useState("");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        const response = await fetch("/api/payments");
        if (response.ok) {
          const data = await response.json();
          setPayments(data);
        }
      } catch (error) {
        console.error("Error fetching payments:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPayments();
  }, []);

  const filtered = payments.filter((p) =>
    p.studentId.toLowerCase().includes(search.toLowerCase()) || p.id.toLowerCase().includes(search.toLowerCase())
  );

  const fmt = (n: number) => `₱${n.toLocaleString()}`;
  const statusIcon = (s: string) => {
    const lower = s.toLowerCase();
    if (lower === "completed" || lower === "paid") return <CheckCircle className="h-3.5 w-3.5 text-success" />;
    if (lower === "failed") return <XCircle className="h-3.5 w-3.5 text-destructive" />;
    return <Clock className="h-3.5 w-3.5 text-warning" />;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Payments</h1>
        <p className="text-sm text-muted-foreground">Track and manage all payment transactions</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search payments..."
          className="w-full rounded-lg border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent" />
      </div>

      <div className="space-y-2">
        {filtered.map((p, i) => {
          const date = new Date(p.createdAt).toLocaleDateString();
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className="flex items-center justify-between rounded-xl border bg-card px-5 py-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{p.studentId}</p>
                  <p className="text-xs text-muted-foreground">{p.id} · {p.referenceNumber}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-heading text-sm font-bold text-foreground">{fmt(p.amount)}</span>
                <span className="text-[10px] text-muted-foreground">{date}</span>
                <div className="flex items-center gap-1">{statusIcon(p.status)}<span className="text-xs font-medium">{p.status}</span></div>
              </div>
            </motion.div>
          );
        })}
        {filtered.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No payments found</p>}
      </div>
    </div>
  );
}
