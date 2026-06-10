import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FileText, Search, CheckCircle, Clock } from "lucide-react";
import { motion } from "framer-motion";

export const Route = createFileRoute("/dashboard/registrar/transcripts")({
  component: RegistrarTranscripts,
});

const documentRequests: Array<{
  id: string;
  student: string;
  studentId: string;
  type: string;
  status: string;
  requestDate: string;
  copies: number;
}> = [];

function RegistrarTranscripts() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const filtered = documentRequests.filter((r) => {
    const matchSearch = r.student.toLowerCase().includes(search.toLowerCase()) || r.studentId.includes(search);
    const matchStatus = statusFilter === "All" || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-foreground">Transcripts & Certificates</h1>
        <p className="text-sm text-muted-foreground">Process document requests from students</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4 shadow-sm text-center">
          <p className="font-heading text-2xl font-bold text-foreground">{documentRequests.length}</p>
          <p className="text-xs text-muted-foreground">Total Requests</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm text-center">
          <p className="font-heading text-2xl font-bold text-success">{documentRequests.filter((r) => r.status === "Ready").length}</p>
          <p className="text-xs text-muted-foreground">Ready for Release</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm text-center">
          <p className="font-heading text-2xl font-bold text-warning">{documentRequests.filter((r) => r.status === "Processing").length}</p>
          <p className="text-xs text-muted-foreground">Processing</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by student name or ID..."
            className="w-full rounded-lg border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent" />
        </div>
        <div className="flex gap-1">
          {["All", "Processing", "Ready"].map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${statusFilter === s ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {filtered.map((r, i) => (
          <motion.div key={r.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
            className="flex items-center justify-between rounded-xl border bg-card px-5 py-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{r.student} <span className="text-xs text-muted-foreground">({r.studentId})</span></p>
                <p className="text-xs text-muted-foreground">{r.type} · {r.copies} {r.copies > 1 ? "copies" : "copy"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-muted-foreground">{r.requestDate}</span>
              <div className="flex items-center gap-1">
                {r.status === "Ready" ? <CheckCircle className="h-3.5 w-3.5 text-success" /> : <Clock className="h-3.5 w-3.5 text-warning" />}
                <span className={`text-xs font-medium ${r.status === "Ready" ? "text-success" : "text-warning"}`}>{r.status}</span>
              </div>
            </div>
          </motion.div>
        ))}
        {filtered.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No transcript requests found</p>}
      </div>
    </div>
  );
}
