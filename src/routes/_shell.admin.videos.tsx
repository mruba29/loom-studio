import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Clapperboard,
  Search,
  Trash2,
  Eye,
  Sliders,
  Play,
  CheckSquare,
  Square,
  LayoutGrid,
  List,
  Edit3,
  AlertCircle,
  CheckCircle,
  Loader2,
  Clock,
  Filter,
  X,
  Save,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { formatDuration, formatDate, type Video } from "@/lib/videos";
import { VideoCard, EmptyState, Thumbnail } from "@/components/video-card";

export const Route = createFileRoute("/_shell/admin/videos")({
  head: () => ({
    meta: [
      { title: "Video Management — Loom Studio CMS" },
      {
        name: "description",
        content: "Search, filter, edit metadata, and manage video recordings across your organization.",
      },
    ],
  }),
  component: VideoManagementPage,
});

export function StatusBadge({ status }: { status?: string | undefined }) {
  const s = (status || "Published").toLowerCase();

  if (s === "published" || s === "ready") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Published
      </span>
    );
  }
  if (s === "processing" || s === "uploading") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 border border-blue-500/20 animate-pulse">
        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
        Processing
      </span>
    );
  }
  if (s === "needs review" || s === "flagged") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 border border-amber-500/20">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Needs Review
      </span>
    );
  }
  if (s === "failed" || s === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive border border-destructive/20">
        <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
        {s === "rejected" ? "Rejected" : "Failed"}
      </span>
    );
  }
  if (s === "draft") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground border">
        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
        Draft
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground capitalize">
      {status}
    </span>
  );
}

function VideoManagementPage() {
  const { videos, remove, updateVideo, user, loading, error } = useVideos();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Edit Video Modal state
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editStatus, setEditStatus] = useState<string>("Published");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editSuccessMsg, setEditSuccessMsg] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteModalVideo, setDeleteModalVideo] = useState<Video | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const filtered = videos.filter((v) => {
    const matchesSearch =
      v.title.toLowerCase().includes(search.toLowerCase()) ||
      v.id.toLowerCase().includes(search.toLowerCase()) ||
      (v.author?.name && v.author.name.toLowerCase().includes(search.toLowerCase())) ||
      (v.tags && v.tags.some((t) => t.toLowerCase().includes(search.toLowerCase())));

    const vStatus = (v.status || "Published").toLowerCase();
    const matchesStatus =
      statusFilter === "all" ||
      vStatus === statusFilter.toLowerCase() ||
      (statusFilter === "Published" && (vStatus === "published" || vStatus === "ready")) ||
      (statusFilter === "Needs Review" && (vStatus === "needs review" || vStatus === "flagged"));

    const matchesVisibility = visibilityFilter === "all" || v.visibility === visibilityFilter;

    return matchesSearch && matchesStatus && matchesVisibility;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const selectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((v) => v.id));
    }
  };

  const openEditModal = (v: Video) => {
    // Check authorization: must be owner or admin
    const canEdit = user?.role === "admin" || v.ownerId === user?.id || v.author?.id === user?.id;
    if (!canEdit) {
      alert("Unauthorized: You can only edit videos you own or with administrator permissions.");
      return;
    }
    setEditingVideo(v);
    setEditTitle(v.title);
    setEditDesc(v.description || "");
    setEditStatus(v.status || "Published");
    setEditSuccessMsg(null);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    setSavingEdit(true);
    setEditSuccessMsg(null);

    try {
      await updateVideo(editingVideo.id, {
        title: editTitle.trim() || editingVideo.title,
        description: editDesc.trim(),
        status: editStatus as Video["status"],
      });
      setEditSuccessMsg("Video metadata updated successfully!");
      setTimeout(() => {
        setSavingEdit(false);
        setEditingVideo(null);
        setEditSuccessMsg(null);
      }, 700);
    } catch (err) {
      console.error(err);
      setSavingEdit(false);
      alert("Failed to update video metadata.");
    }
  };

  const requestDelete = (v: Video) => {
    // Check authorization
    const canDel = user?.role === "admin" || v.ownerId === user?.id || v.author?.id === user?.id;
    if (!canDel) {
      alert("Unauthorized: You do not have permission to delete this video.");
      return;
    }
    setDeleteModalVideo(v);
    setAuthError(null);
  };

  const confirmDelete = async () => {
    if (!deleteModalVideo) return;
    setDeleting(true);

    try {
      const ok = await remove(deleteModalVideo.id);
      if (ok) {
        setDeleteModalVideo(null);
        setSelectedIds((prev) => prev.filter((id) => id !== deleteModalVideo.id));
      } else {
        setAuthError("Failed to delete video. Check permissions.");
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Error deleting video.");
    } finally {
      setDeleting(false);
    }
  };

  const deleteBatchSelected = async () => {
    if (!confirm(`Permanently take down ${selectedIds.length} video(s)?`)) return;
    for (const id of selectedIds) {
      await remove(id);
    }
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-1">
            <Clapperboard className="h-3.5 w-3.5" />
            <span>Platform Content Management System</span>
          </div>
          <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
            Video Management
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Search, filter by status, inspect details, edit metadata, and manage storage catalog.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode("table")}
            className={`btn p-2 text-xs rounded-xl ${
              viewMode === "table" ? "bg-card shadow-xs border font-bold" : "btn-ghost"
            }`}
            title="Table layout"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode("grid")}
            className={`btn p-2 text-xs rounded-xl ${
              viewMode === "grid" ? "bg-card shadow-xs border font-bold" : "btn-ghost"
            }`}
            title="Card grid layout"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Catalog Total</span>
          <p className="text-2xl font-black text-foreground">{videos.length}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Published</span>
          <p className="text-2xl font-black text-emerald-600">
            {
              videos.filter(
                (v) => (v.status || "Published").toLowerCase() === "published" || v.status === "ready"
              ).length
            }
          </p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Needs Review</span>
          <p className="text-2xl font-black text-amber-600">
            {
              videos.filter(
                (v) => (v.status || "").toLowerCase() === "needs review" || v.status === "flagged"
              ).length
            }
          </p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Processing Queue</span>
          <p className="text-2xl font-black text-blue-600">
            {videos.filter((v) => (v.status || "").toLowerCase() === "processing").length}
          </p>
        </div>
      </div>

      {/* Toolbar: Search & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by title, creator, ID, tags…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>

        {/* Filter by Status & Visibility */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field text-xs py-1.5 sm:w-36 font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="Published">Published</option>
              <option value="Processing">Processing</option>
              <option value="Needs Review">Needs Review</option>
              <option value="Draft">Draft</option>
              <option value="Failed">Failed</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value)}
            className="input-field text-xs py-1.5 sm:w-32"
          >
            <option value="all">All Visibility</option>
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>
        </div>
      </div>

      {/* Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between rounded-2xl bg-primary/10 border border-primary/20 px-4 py-2.5 text-xs text-primary font-semibold animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4" />
            <span>{selectedIds.length} video(s) selected</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                selectedIds.forEach((id) => updateVideo(id, { visibility: "public" }));
                setSelectedIds([]);
              }}
              className="btn btn-outline py-1 px-2.5 text-xs bg-card"
            >
              Set Public
            </button>
            <button
              onClick={() => {
                selectedIds.forEach((id) => updateVideo(id, { visibility: "private" }));
                setSelectedIds([]);
              }}
              className="btn btn-outline py-1 px-2.5 text-xs bg-card"
            >
              Set Private
            </button>
            <button onClick={deleteBatchSelected} className="btn btn-danger py-1 px-3 text-xs">
              <Trash2 className="h-3.5 w-3.5" /> Delete Selected
            </button>
          </div>
        </div>
      )}

      {/* Loading & Error States */}
      {loading && (
        <div className="p-12 text-center space-y-2">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-xs text-muted-foreground font-medium">Loading CMS catalog…</p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Error loading videos from server: {error}</span>
        </div>
      )}

      {/* Empty State */}
      {!loading && filtered.length === 0 && (
        <EmptyState
          title="No videos match your criteria"
          text="Try adjusting your search query or status filters to view catalog items."
          action={
            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setVisibilityFilter("all");
              }}
              className="btn btn-outline text-xs"
            >
              Clear filters
            </button>
          }
        />
      )}

      {/* Card Grid Layout */}
      {!loading && filtered.length > 0 && viewMode === "grid" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((v) => (
            <div key={v.id} className="relative">
              <VideoCard video={v} />
              <div className="absolute top-5 left-5 z-10">
                <StatusBadge status={v.status} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Table Layout */}
      {!loading && filtered.length > 0 && viewMode === "table" && (
        <div className="rounded-3xl border bg-card overflow-hidden shadow-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
              <tr>
                <th className="p-3.5 w-10">
                  <button onClick={selectAll} className="text-muted-foreground hover:text-foreground">
                    {selectedIds.length === filtered.length && filtered.length > 0 ? (
                      <CheckSquare className="h-4 w-4 text-primary" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="p-3.5">Video Title & ID</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Owner / Creator</th>
                <th className="p-3.5">Duration</th>
                <th className="p-3.5">Access</th>
                <th className="p-3.5">Upload Date</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((v) => (
                <tr key={v.id} className="hover:bg-muted/30 transition">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(v.id)}
                      onChange={() => toggleSelect(v.id)}
                      className="rounded border-input accent-primary"
                    />
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <Link to="/videos/$videoId" params={{ videoId: v.id }} className="shrink-0">
                        <div
                          className="h-10 w-16 rounded-lg grid place-items-center text-white overflow-hidden shadow-xs relative"
                          style={{
                            background: `linear-gradient(135deg, oklch(0.6 0.18 ${v.hue}), oklch(0.45 0.2 ${v.hue + 30}))`,
                          }}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                        </div>
                      </Link>
                      <div>
                        <Link
                          to="/videos/$videoId"
                          params={{ videoId: v.id }}
                          className="font-bold text-foreground hover:text-primary transition line-clamp-1"
                        >
                          {v.title}
                        </Link>
                        <span className="text-[10px] font-mono text-muted-foreground">{v.id}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <StatusBadge status={v.status} />
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold">{v.author?.name || "Workspace Member"}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {v.author?.email || "internal"}
                    </p>
                  </td>
                  <td className="p-3.5 font-mono">{formatDuration(v.durationSec)}</td>
                  <td className="p-3.5">
                    <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-bold capitalize text-foreground">
                      {v.visibility || "public"}
                    </span>
                  </td>
                  <td className="p-3.5 text-muted-foreground">{formatDate(v.createdAt)}</td>
                  <td className="p-3.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        to="/videos/$videoId"
                        params={{ videoId: v.id }}
                        className="btn btn-ghost p-1.5"
                        title="Open video details & player"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        onClick={() => openEditModal(v)}
                        className="btn btn-ghost p-1.5 text-foreground hover:text-primary"
                        title="Edit title & description"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => requestDelete(v)}
                        className="btn btn-ghost p-1.5 text-destructive hover:bg-destructive/10"
                        title="Delete video (requires confirmation)"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Video Details Modal */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-overlay backdrop-blur-xs" onClick={() => setEditingVideo(null)} />
          <div className="relative w-full max-w-lg rounded-3xl border bg-card p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="text-base font-bold text-foreground">Edit Video Details</h3>
              <button onClick={() => setEditingVideo(null)} className="btn btn-ghost p-1">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveEdit} className="mt-4 space-y-4">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Title *</span>
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="input-field"
                  disabled={savingEdit}
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Description</span>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="input-field h-24 resize-none"
                  disabled={savingEdit}
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Status</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="input-field text-xs py-1.5"
                  disabled={savingEdit}
                >
                  <option value="Published">Published</option>
                  <option value="Processing">Processing</option>
                  <option value="Needs Review">Needs Review</option>
                  <option value="Draft">Draft</option>
                  <option value="Failed">Failed</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </label>

              {editSuccessMsg && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 text-emerald-500" />
                  <span>{editSuccessMsg}</span>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingVideo(null)}
                  className="btn btn-outline flex-1 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !editTitle.trim()}
                  className="btn btn-primary flex-1 font-bold text-xs"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" /> Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation & Authorization Modal */}
      {deleteModalVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-overlay backdrop-blur-xs" onClick={() => !deleting && setDeleteModalVideo(null)} />
          <div className="relative w-full max-w-md rounded-3xl border bg-card p-6 shadow-2xl animate-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-center gap-3 text-destructive">
              <div className="h-10 w-10 rounded-full bg-destructive/10 grid place-items-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Confirm Permanent Deletion</h3>
                <p className="text-xs text-muted-foreground">This action requires authorization and cannot be undone.</p>
              </div>
            </div>

            <div className="rounded-2xl border bg-muted/30 p-3 space-y-1 text-xs">
              <p className="font-bold text-foreground truncate">{deleteModalVideo.title}</p>
              <p className="text-[11px] text-muted-foreground font-mono">ID: {deleteModalVideo.id}</p>
              <p className="text-[11px] text-muted-foreground">
                Author: {deleteModalVideo.author?.name || "Workspace Member"}
              </p>
            </div>

            {authError && (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                {authError}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                disabled={deleting}
                onClick={() => setDeleteModalVideo(null)}
                className="btn btn-outline flex-1 text-xs"
              >
                Cancel
              </button>
              <button
                disabled={deleting}
                onClick={confirmDelete}
                className="btn btn-danger flex-1 font-bold text-xs"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Deleting…
                  </>
                ) : (
                  "Confirm & Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
