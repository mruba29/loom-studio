import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Search,
  ExternalLink,
  Eye,
  Clock,
  Sparkles,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import type { ModerationReport } from "@/lib/videos";

export const Route = createFileRoute("/_shell/admin/moderation")({
  head: () => ({
    meta: [
      { title: "Moderator Review Queue — Loom Studio" },
      {
        name: "description",
        content: "Review and enforce content moderation and safety guidelines.",
      },
    ],
  }),
  component: ModerationQueuePage,
});

function ModerationQueuePage() {
  const { moderationReports, updateModerationStatus, user } = useVideos();
  const [filterStatus, setFilterStatus] = useState<string>("pending");
  const [search, setSearch] = useState("");
  const [selectedReport, setSelectedReport] = useState<ModerationReport | null>(null);
  const [moderatorNotes, setModeratorNotes] = useState("");

  const pendingCount = moderationReports.filter((r) => r.status === "pending").length;
  const approvedCount = moderationReports.filter((r) => r.status === "approved").length;
  const rejectedCount = moderationReports.filter((r) => r.status === "rejected").length;
  const escalatedCount = moderationReports.filter((r) => r.status === "escalated").length;

  const filtered = moderationReports.filter((r) => {
    const matchesStatus = filterStatus === "all" || r.status === filterStatus;
    const matchesSearch =
      r.videoTitle.toLowerCase().includes(search.toLowerCase()) ||
      r.id.toLowerCase().includes(search.toLowerCase()) ||
      r.creatorName.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleAction = (status: ModerationReport["status"]) => {
    if (selectedReport) {
      updateModerationStatus(selectedReport.id, status, moderatorNotes);
      setSelectedReport(null);
      setModeratorNotes("");
    }
  };

  const getSeverityBadge = (sev: ModerationReport["severity"]) => {
    switch (sev) {
      case "high":
        return (
          <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-600 border border-red-200">
            High Severity
          </span>
        );
      case "medium":
        return (
          <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600 border border-amber-200">
            Medium
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600 border border-blue-200">
            Low
          </span>
        );
    }
  };

  const getStatusBadge = (st: ModerationReport["status"]) => {
    switch (st) {
      case "pending":
        return (
          <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-700">
            Pending Review
          </span>
        );
      case "approved":
        return (
          <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-700">
            Approved
          </span>
        );
      case "rejected":
        return (
          <span className="rounded-md bg-red-500/10 px-2 py-0.5 text-xs font-bold text-red-700">
            Taken Down
          </span>
        );
      case "escalated":
        return (
          <span className="rounded-md bg-purple-500/10 px-2 py-0.5 text-xs font-bold text-purple-700">
            Escalated
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 mb-1 border border-amber-200">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Content Moderation Queue</span>
          </div>
          <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
            Moderator Review Queue
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Evaluate reported videos, inspect flagged speech transcripts, and enforce workspace
            policy.
          </p>
        </div>

        <div className="rounded-2xl border bg-card px-4 py-2 text-xs text-muted-foreground shadow-xs">
          Role: <strong className="text-foreground capitalize">{user?.role}</strong>
        </div>
      </div>

      {/* Metric Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Pending Queue</span>
          <p className="text-2xl font-black text-amber-600">{pendingCount}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Approved (Cleared)</span>
          <p className="text-2xl font-black text-emerald-600">{approvedCount}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Removed / Taken Down</span>
          <p className="text-2xl font-black text-red-600">{rejectedCount}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Escalated</span>
          <p className="text-2xl font-black text-purple-600">{escalatedCount}</p>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 border text-xs font-semibold overflow-x-auto">
          {[
            { id: "pending", label: `Pending (${pendingCount})` },
            { id: "approved", label: "Approved" },
            { id: "rejected", label: "Taken Down" },
            { id: "escalated", label: "Escalated" },
            { id: "all", label: "All Reports" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`rounded-lg px-3 py-1.5 whitespace-nowrap transition ${
                filterStatus === tab.id
                  ? "bg-card text-foreground font-bold shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search report ID, title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Reports Table */}
      <div className="rounded-3xl border bg-card overflow-hidden shadow-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
            <tr>
              <th className="p-3.5">Report ID</th>
              <th className="p-3.5">Flagged Video</th>
              <th className="p-3.5">Creator</th>
              <th className="p-3.5">Reason</th>
              <th className="p-3.5">Severity</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length > 0 ? (
              filtered.map((report) => (
                <tr key={report.id} className="hover:bg-muted/30 transition">
                  <td className="p-3.5 font-mono font-bold text-muted-foreground">{report.id}</td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-9 w-14 rounded-lg grid place-items-center text-white shrink-0"
                        style={{
                          background: `linear-gradient(135deg, oklch(0.6 0.18 ${report.thumbnailHue}), oklch(0.4 0.22 ${report.thumbnailHue + 30}))`,
                        }}
                      >
                        <Play className="h-3 w-3 fill-current" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground line-clamp-1">
                          {report.videoTitle}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Flagged {report.flaggedAt}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 font-medium">{report.creatorName}</td>
                  <td className="p-3.5">
                    <span className="capitalize font-semibold text-foreground">
                      {report.reason}
                    </span>
                  </td>
                  <td className="p-3.5">{getSeverityBadge(report.severity)}</td>
                  <td className="p-3.5">{getStatusBadge(report.status)}</td>
                  <td className="p-3.5 text-right">
                    <button
                      onClick={() => {
                        setSelectedReport(report);
                        setModeratorNotes(report.notes || "");
                      }}
                      className="btn btn-outline py-1 px-3 text-xs font-bold"
                    >
                      <Eye className="h-3.5 w-3.5" /> Review
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  No moderation reports found matching your criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Review Modal Dialog */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs"
            onClick={() => setSelectedReport(null)}
          />
          <div className="relative w-full max-w-2xl rounded-3xl border bg-card p-6 sm:p-8 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="text-xs font-mono font-bold text-muted-foreground">
                  Report #{selectedReport.id}
                </span>
                <h3 className="text-xl font-bold text-foreground mt-0.5">
                  {selectedReport.videoTitle}
                </h3>
              </div>
              {getStatusBadge(selectedReport.status)}
            </div>

            {/* Video preview & excerpt */}
            <div className="rounded-2xl bg-muted/40 p-4 border space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-muted-foreground">Flagged Snippet Excerpt:</span>
                <span className="font-mono text-primary">
                  @ Timestamp {selectedReport.flaggedTimestampSec}s
                </span>
              </div>
              <p className="text-xs italic bg-card p-3 rounded-xl border text-foreground/90">
                "{selectedReport.excerpt}"
              </p>
              <div className="text-[11px] text-muted-foreground flex items-center justify-between pt-1">
                <span>Reporter: {selectedReport.reporter}</span>
                <span>Flagged {selectedReport.flaggedAt}</span>
              </div>
            </div>

            {/* Moderator Notes input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Moderator Decision Notes
              </label>
              <textarea
                rows={3}
                value={moderatorNotes}
                onChange={(e) => setModeratorNotes(e.target.value)}
                placeholder="Add audit rationale for this decision…"
                className="input-field text-xs"
              />
            </div>

            {/* Decision Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t">
              <button onClick={() => setSelectedReport(null)} className="btn btn-outline text-xs">
                Close
              </button>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleAction("escalated")}
                  className="btn btn-outline text-xs font-bold text-purple-700"
                >
                  <AlertTriangle className="h-3.5 w-3.5" /> Escalate
                </button>
                <button
                  onClick={() => handleAction("rejected")}
                  className="btn btn-danger text-xs font-bold"
                >
                  <XCircle className="h-3.5 w-3.5" /> Remove Video
                </button>
                <button
                  onClick={() => handleAction("approved")}
                  className="btn btn-primary text-xs font-bold shadow-glow"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Keep
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
