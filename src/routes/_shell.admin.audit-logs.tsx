import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  FileText,
  Download,
  Search,
  Filter,
  Shield,
  AlertTriangle,
  Info,
  Calendar,
  Terminal,
  Clock,
  Sparkles,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import type { AuditLogItem } from "@/lib/videos";

export const Route = createFileRoute("/_shell/admin/audit-logs")({
  head: () => ({
    meta: [
      { title: "Reports & Audit Logs — Loom Studio" },
      {
        name: "description",
        content: "Compliance audit trail, security events, and administrative reports.",
      },
    ],
  }),
  component: AuditLogsPage,
});

function AuditLogsPage() {
  const { auditLogs } = useVideos();
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [selectedLogPayload, setSelectedLogPayload] = useState<AuditLogItem | null>(null);

  const filtered = auditLogs.filter((log) => {
    const matchesSearch =
      log.actor.toLowerCase().includes(search.toLowerCase()) ||
      log.actorEmail.toLowerCase().includes(search.toLowerCase()) ||
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      log.target.toLowerCase().includes(search.toLowerCase());
    const matchesSeverity = severityFilter === "all" || log.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const downloadCSV = () => {
    const headers = "ID,Timestamp,Actor,Email,Action,Target,Severity,IP,Details\n";
    const rows = filtered
      .map(
        (l) =>
          `"${l.id}","${l.timestamp}","${l.actor}","${l.actorEmail}","${l.action}","${l.target}","${l.severity}","${l.ip}","${l.details || ""}"`,
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `audit-logs-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getSeverityBadge = (sev: AuditLogItem["severity"]) => {
    switch (sev) {
      case "critical":
        return (
          <span className="rounded-full bg-red-500/10 px-2.5 py-0.5 text-[10px] font-bold text-red-600 border border-red-200">
            Critical
          </span>
        );
      case "warning":
        return (
          <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-600 border border-amber-200">
            Warning
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-bold text-blue-600 border border-blue-200">
            Info
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-1">
            <FileText className="h-3.5 w-3.5" />
            <span>Compliance & Security Audit Trail</span>
          </div>
          <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
            Reports and Audit Logs
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Immutable log of user authentication, permission changes, video actions, and moderation
            decisions.
          </p>
        </div>

        <button
          onClick={downloadCSV}
          className="btn btn-outline self-start sm:self-auto text-xs font-bold"
        >
          <Download className="h-4 w-4" /> Export CSV Log
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Logged Events (24h)</span>
          <p className="text-2xl font-black text-foreground">{auditLogs.length}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Security Warnings</span>
          <p className="text-2xl font-black text-amber-600">
            {auditLogs.filter((l) => l.severity === "warning").length}
          </p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Critical Flags</span>
          <p className="text-2xl font-black text-red-600">
            {auditLogs.filter((l) => l.severity === "critical").length}
          </p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Log Retention</span>
          <p className="text-2xl font-black text-primary">365 Days</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search actor, action, IP…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="input-field text-xs py-1.5 sm:w-36"
          >
            <option value="all">All Severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="rounded-3xl border bg-card overflow-hidden shadow-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
            <tr>
              <th className="p-3.5">Timestamp</th>
              <th className="p-3.5">Actor</th>
              <th className="p-3.5">Action Event</th>
              <th className="p-3.5">Target Resource</th>
              <th className="p-3.5 hidden md:table-cell">IP & Location</th>
              <th className="p-3.5">Severity</th>
              <th className="p-3.5 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((log) => (
              <tr key={log.id} className="hover:bg-muted/30 transition">
                <td className="p-3.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                  {log.timestamp}
                </td>
                <td className="p-3.5">
                  <p className="font-bold text-foreground">{log.actor}</p>
                  <p className="text-[10px] text-muted-foreground">{log.actorEmail}</p>
                </td>
                <td className="p-3.5 font-mono font-bold text-primary">{log.action}</td>
                <td className="p-3.5 text-foreground/90 font-medium max-w-[200px] truncate">
                  {log.target}
                </td>
                <td className="p-3.5 hidden md:table-cell font-mono text-[11px] text-muted-foreground">
                  {log.ip}
                </td>
                <td className="p-3.5">{getSeverityBadge(log.severity)}</td>
                <td className="p-3.5 text-right">
                  <button
                    onClick={() => setSelectedLogPayload(log)}
                    className="btn btn-ghost py-1 px-2 text-[11px] font-semibold"
                  >
                    Payload
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Payload Modal Dialog */}
      {selectedLogPayload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs"
            onClick={() => setSelectedLogPayload(null)}
          />
          <div className="relative w-full max-w-lg rounded-3xl border bg-card p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="text-xs font-mono font-bold text-muted-foreground">
                  Event ID #{selectedLogPayload.id}
                </span>
                <h3 className="text-base font-bold text-foreground font-mono">
                  {selectedLogPayload.action}
                </h3>
              </div>
              {getSeverityBadge(selectedLogPayload.severity)}
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-muted-foreground">
                Event Metadata Details:
              </span>
              <p className="text-xs bg-muted/30 p-3 rounded-xl border text-foreground/90">
                {selectedLogPayload.details || "Standard session event recorded."}
              </p>
            </div>

            <div className="rounded-2xl bg-black p-4 font-mono text-xs text-emerald-400 space-y-1 border border-neutral-800 overflow-x-auto">
              <p className="text-neutral-500">// Structured Event JSON Payload</p>
              <pre>{JSON.stringify(selectedLogPayload, null, 2)}</pre>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedLogPayload(null)}
                className="btn btn-outline text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
