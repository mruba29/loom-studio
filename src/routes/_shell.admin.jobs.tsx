import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Server,
  RotateCw,
  XCircle,
  CheckCircle2,
  Clock,
  Terminal,
  Cpu,
  Search,
  AlertCircle,
  Play,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import type { ProcessingJob } from "@/lib/videos";

export const Route = createFileRoute("/_shell/admin/jobs")({
  head: () => ({
    meta: [
      { title: "Processing Jobs — Loom Studio" },
      {
        name: "description",
        content: "Monitor video transcoding, speech-to-text, and AI moderation pipeline jobs.",
      },
    ],
  }),
  component: ProcessingJobsPage,
});

function ProcessingJobsPage() {
  const { processingJobs, retryJob, cancelJob } = useVideos();
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedJobForLogs, setSelectedJobForLogs] = useState<ProcessingJob | null>(null);

  const activeCount = processingJobs.filter((j) => j.status === "processing").length;
  const queuedCount = processingJobs.filter((j) => j.status === "queued").length;
  const completedCount = processingJobs.filter((j) => j.status === "completed").length;
  const failedCount = processingJobs.filter((j) => j.status === "failed").length;

  const filtered = processingJobs.filter((j) => {
    const matchesStatus = filterStatus === "all" || j.status === filterStatus;
    const matchesSearch =
      j.videoTitle.toLowerCase().includes(search.toLowerCase()) ||
      j.id.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: ProcessingJob["status"]) => {
    switch (status) {
      case "processing":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-xs font-bold text-blue-600 border border-blue-200">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-ping" />
            Processing
          </span>
        );
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-600 border border-emerald-200">
            <CheckCircle2 className="h-3 w-3" /> Completed
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-bold text-red-600 border border-red-200">
            <XCircle className="h-3 w-3" /> Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-600 border border-amber-200">
            <Clock className="h-3 w-3" /> Queued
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
            <Server className="h-3.5 w-3.5" />
            <span>Worker Node Infrastructure</span>
          </div>
          <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
            Processing Jobs
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitor real-time transcoding queues, Whisper STT engines, and frame analysis workers.
          </p>
        </div>
      </div>

      {/* Visual Pipeline Stages Map */}
      <div className="rounded-3xl border bg-card p-5 shadow-card space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Ingestion & Processing Pipeline Architecture
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
          <div className="p-3 rounded-2xl bg-muted/40 border">
            <span className="font-bold text-foreground">1. Ingest</span>
            <p className="text-[10px] text-muted-foreground mt-0.5">Direct S3 / R2 Upload</p>
          </div>
          <div className="p-3 rounded-2xl bg-muted/40 border">
            <span className="font-bold text-foreground">2. Transcode</span>
            <p className="text-[10px] text-muted-foreground mt-0.5">FFmpeg 1080p & 720p HLS</p>
          </div>
          <div className="p-3 rounded-2xl bg-muted/40 border">
            <span className="font-bold text-foreground">3. Audio Extract</span>
            <p className="text-[10px] text-muted-foreground mt-0.5">16kHz Mono WAV</p>
          </div>
          <div className="p-3 rounded-2xl bg-muted/40 border">
            <span className="font-bold text-foreground">4. Whisper AI</span>
            <p className="text-[10px] text-muted-foreground mt-0.5">Speech-to-Text STT</p>
          </div>
          <div className="p-3 rounded-2xl bg-muted/40 border col-span-2 sm:col-span-1">
            <span className="font-bold text-foreground">5. Moderation</span>
            <p className="text-[10px] text-muted-foreground mt-0.5">Frame & Safety Scan</p>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Active Processing</span>
          <p className="text-2xl font-black text-blue-600">{activeCount}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Queued</span>
          <p className="text-2xl font-black text-amber-600">{queuedCount}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Completed (24h)</span>
          <p className="text-2xl font-black text-emerald-600">{completedCount}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Failed (24h)</span>
          <p className="text-2xl font-black text-red-600">{failedCount}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 border text-xs font-semibold overflow-x-auto">
          {[
            { id: "all", label: "All Jobs" },
            { id: "processing", label: `Processing (${activeCount})` },
            { id: "completed", label: "Completed" },
            { id: "failed", label: `Failed (${failedCount})` },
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
            placeholder="Search job ID or video…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Jobs Table */}
      <div className="rounded-3xl border bg-card overflow-hidden shadow-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
            <tr>
              <th className="p-3.5">Job ID & Video</th>
              <th className="p-3.5">Pipeline Stage</th>
              <th className="p-3.5">Progress</th>
              <th className="p-3.5 hidden md:table-cell">Worker Node</th>
              <th className="p-3.5 hidden sm:table-cell">Duration</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((job) => (
              <tr key={job.id} className="hover:bg-muted/30 transition">
                <td className="p-3.5">
                  <p className="font-bold text-foreground">{job.videoTitle}</p>
                  <span className="font-mono text-[10px] text-muted-foreground">{job.id}</span>
                </td>
                <td className="p-3.5 font-medium">{job.stage}</td>
                <td className="p-3.5 w-40">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono">
                      <span>{job.progress}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          job.status === "failed" ? "bg-red-500" : "bg-primary"
                        }`}
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="p-3.5 hidden md:table-cell font-mono text-muted-foreground">
                  {job.workerNode}
                </td>
                <td className="p-3.5 hidden sm:table-cell font-mono text-muted-foreground">
                  {job.duration}
                </td>
                <td className="p-3.5">{getStatusBadge(job.status)}</td>
                <td className="p-3.5 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => setSelectedJobForLogs(job)}
                      className="btn btn-outline py-1 px-2.5 text-xs font-semibold"
                      title="Inspect execution logs"
                    >
                      <Terminal className="h-3.5 w-3.5" /> Logs
                    </button>
                    {job.status === "failed" && (
                      <button
                        onClick={() => retryJob(job.id)}
                        className="btn btn-primary py-1 px-2.5 text-xs font-bold"
                        title="Retry job"
                      >
                        <RotateCw className="h-3.5 w-3.5" /> Retry
                      </button>
                    )}
                    {job.status === "processing" && (
                      <button
                        onClick={() => cancelJob(job.id)}
                        className="btn btn-ghost py-1 px-2 text-xs text-destructive hover:bg-destructive/10"
                        title="Cancel job"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Execution Logs Modal Dialog */}
      {selectedJobForLogs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs"
            onClick={() => setSelectedJobForLogs(null)}
          />
          <div className="relative w-full max-w-2xl rounded-3xl border bg-card p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="text-xs font-mono font-bold text-muted-foreground">
                  Execution Log #{selectedJobForLogs.id}
                </span>
                <h3 className="text-base font-bold text-foreground">
                  {selectedJobForLogs.stage} — {selectedJobForLogs.videoTitle}
                </h3>
              </div>
              {getStatusBadge(selectedJobForLogs.status)}
            </div>

            {/* Terminal Window View */}
            <div className="rounded-2xl bg-black p-4 font-mono text-xs text-emerald-400 space-y-1.5 max-h-72 overflow-y-auto border border-neutral-800">
              <p className="text-neutral-500">
                [2026-10-24 20:30:00] Job dispatched to worker: {selectedJobForLogs.workerNode}
              </p>
              <p className="text-neutral-500">
                [2026-10-24 20:30:02] Ingest verification: Container WebM header parsed
                successfully.
              </p>
              <p className="text-neutral-500">
                [2026-10-24 20:30:05] Audio stream separated: 48000Hz stereo to 16000Hz mono PCM.
              </p>
              <p className="text-emerald-400">
                [2026-10-24 20:30:15] Whisper STT model loaded: multilingual-v3 (FP16).
              </p>
              <p className="text-emerald-400">
                [2026-10-24 20:30:28] Progress: {selectedJobForLogs.progress}% of frames processed.
              </p>
              {selectedJobForLogs.error ? (
                <p className="text-red-400 font-bold">
                  [2026-10-24 20:31:02] ERROR: {selectedJobForLogs.error}
                </p>
              ) : (
                <p className="text-blue-400">
                  [2026-10-24 20:31:05] Transcode profile applied: CRF 21, VP9 codec, HLS
                  segmentation.
                </p>
              )}
            </div>

            <div className="flex justify-between items-center pt-2">
              <span className="text-xs text-muted-foreground font-mono">
                Duration: {selectedJobForLogs.duration}
              </span>
              <button
                onClick={() => setSelectedJobForLogs(null)}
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
