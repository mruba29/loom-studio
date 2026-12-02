import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Trash2,
  Star,
  Plus,
  Play,
  CheckSquare,
  Square,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { filterAndSort, type SortKey } from "@/lib/videos";
import { EmptyState, VideoCard } from "@/components/video-card";
import { StatusBadge } from "./_shell.admin.videos";

export const Route = createFileRoute("/_shell/videos/")({
  head: () => ({
    meta: [
      { title: "My Videos — Loom Studio" },
      {
        name: "description",
        content: "Search, filter, organize, and manage your library of video recordings.",
      },
    ],
  }),
  component: MyVideosPage,
});

import { formatDuration, formatDate } from "@/lib/videos";

function MyVideosPage() {
  const { videos, user, remove, toggleFavorite, loading, error } = useVideos();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [activeFilter, setActiveFilter] = useState<"all" | "favorites" | "shared">("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 9;

  // Show videos belonging to the logged-in user
  const myVideos = user
    ? videos.filter((v) => v.ownerId === user.id || v.author?.id === user.id)
    : [];

  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeFilter, statusFilter, sort]);

  // Filter by tab & status
  let filtered = filterAndSort(myVideos, search, sort);
  if (activeFilter === "favorites") {
    filtered = filtered.filter((v) => v.favorite);
  } else if (activeFilter === "shared") {
    filtered = filtered.filter((v) => v.shared);
  }

  if (statusFilter !== "all") {
    const target = statusFilter.toLowerCase();
    filtered = filtered.filter((v) => {
      const s = (v.status || "Published").toLowerCase();
      if (target === "published") return s === "published" || s === "ready";
      if (target === "needs review") return s === "needs review" || s === "flagged";
      return s === target;
    });
  }

  // Pagination
  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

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

  const deleteSelected = () => {
    if (confirm(`Delete ${selectedIds.length} selected videos?`)) {
      selectedIds.forEach((id) => remove(id));
      setSelectedIds([]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-foreground">
            My Videos
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {myVideos.length} total recording{myVideos.length === 1 ? "" : "s"} owned by{" "}
            {user?.name || "you"}.
          </p>
        </div>

        <Link
          to="/record"
          className="btn btn-primary shadow-glow self-start sm:self-auto font-bold"
        >
          <Plus className="h-4 w-4" /> New recording
        </Link>
      </div>

      {/* Filter Tabs & Search Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2">
        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 border text-xs font-semibold">
          <button
            onClick={() => setActiveFilter("all")}
            className={`rounded-lg px-3 py-1.5 transition ${
              activeFilter === "all"
                ? "bg-card text-foreground shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            All Videos ({myVideos.length})
          </button>
          <button
            onClick={() => setActiveFilter("favorites")}
            className={`rounded-lg px-3 py-1.5 transition ${
              activeFilter === "favorites"
                ? "bg-card text-foreground shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Favorites ({myVideos.filter((v) => v.favorite).length})
          </button>
          <button
            onClick={() => setActiveFilter("shared")}
            className={`rounded-lg px-3 py-1.5 transition ${
              activeFilter === "shared"
                ? "bg-card text-foreground shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Shared ({myVideos.filter((v) => v.shared).length})
          </button>
        </div>

        {/* Search, Sort & View Mode */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search library…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-8 py-1.5 text-xs"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field text-xs py-1.5 sm:w-32"
          >
            <option value="all">All Statuses</option>
            <option value="Published">Published</option>
            <option value="Processing">Processing</option>
            <option value="Needs Review">Needs Review</option>
            <option value="Draft">Draft</option>
            <option value="Failed">Failed</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="input-field text-xs py-1.5 sm:w-32"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="title">Title A–Z</option>
            <option value="duration">Longest</option>
            <option value="views">Most Views</option>
          </select>

          <div className="flex items-center rounded-xl border bg-card p-0.5">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg transition ${
                viewMode === "grid"
                  ? "bg-accent text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-lg transition ${
                viewMode === "list"
                  ? "bg-accent text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Batch Action Toolbar (When 1+ items selected) */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between rounded-2xl bg-primary/10 border border-primary/20 px-4 py-2.5 text-xs text-primary font-semibold animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4" />
            <span>{selectedIds.length} video(s) selected</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={deleteSelected} className="btn btn-danger py-1 px-3 text-xs">
              <Trash2 className="h-3.5 w-3.5" /> Delete Selected
            </button>
            <button onClick={() => setSelectedIds([])} className="btn btn-ghost py-1 px-2 text-xs">
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Loading & Error States */}
      {loading && (
        <div className="p-12 text-center space-y-2">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-xs text-muted-foreground font-medium">Loading your videos…</p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Error loading videos: {error}</span>
        </div>
      )}

      {/* Main Video View (Grid or List) */}
      {!loading && filtered.length > 0 ? (
        <>
          {viewMode === "grid" ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {paginated.map((v) => (
                <div key={v.id} className="relative group">
                  <VideoCard video={v} />
                  <div className="absolute top-5 left-5 z-10">
                    <StatusBadge status={v.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            // List / Table View
            <div className="rounded-2xl border bg-card overflow-hidden shadow-card">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
                  <tr>
                    <th className="p-3 w-10">
                      <button
                        onClick={selectAll}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        {selectedIds.length === filtered.length ? (
                          <CheckSquare className="h-4 w-4 text-primary" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </th>
                    <th className="p-3">Video Title</th>
                    <th className="p-3 hidden sm:table-cell">Status</th>
                    <th className="p-3 hidden md:table-cell">Duration</th>
                    <th className="p-3 hidden sm:table-cell">Created</th>
                    <th className="p-3 hidden lg:table-cell">Views</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {paginated.map((v) => (
                    <tr key={v.id} className="hover:bg-muted/30 transition">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(v.id)}
                          onChange={() => toggleSelect(v.id)}
                          className="rounded border-input accent-primary"
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <Link
                            to="/videos/$videoId"
                            params={{ videoId: v.id }}
                            className="shrink-0"
                          >
                            <div
                              className="h-10 w-16 rounded-lg grid place-items-center text-white"
                              style={{
                                background: `linear-gradient(135deg, oklch(0.6 0.18 ${v.hue}), oklch(0.45 0.2 ${v.hue + 30}))`,
                              }}
                            >
                              <Play className="h-3 w-3 fill-current" />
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
                            <span className="text-[10px] text-muted-foreground">
                              {v.category || "General"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 hidden sm:table-cell">
                        <StatusBadge status={v.status} />
                      </td>
                      <td className="p-3 hidden md:table-cell font-mono">
                        {formatDuration(v.durationSec)}
                      </td>
                      <td className="p-3 hidden sm:table-cell text-muted-foreground">
                        {formatDate(v.createdAt)}
                      </td>
                      <td className="p-3 hidden lg:table-cell text-muted-foreground font-mono">
                        {(v.views || 0).toLocaleString()}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => toggleFavorite(v.id)}
                            className="btn btn-ghost p-1.5"
                            title="Toggle favorite"
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${v.favorite ? "fill-current text-primary" : ""}`}
                            />
                          </button>
                          <Link
                            to="/videos/$videoId/edit"
                            params={{ videoId: v.id }}
                            className="btn btn-ghost p-1.5"
                            title="Edit details"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            onClick={() => confirm(`Delete "${v.title}"?`) && remove(v.id)}
                            className="btn btn-ghost p-1.5 text-destructive hover:bg-destructive/10"
                            title="Delete"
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

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t text-xs text-muted-foreground">
              <span>
                Showing {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} videos
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="btn btn-outline py-1 px-2.5 text-xs"
                >
                  Previous
                </button>
                <span className="px-2 font-semibold text-foreground">
                  {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="btn btn-outline py-1 px-2.5 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      ) : !loading ? (
        <EmptyState
          title={search ? "No matching videos" : "Your library is empty"}
          text={
            search
              ? `No recordings found matching "${search}".`
              : "Record your first screen or webcam message to start building your library."
          }
          action={
            !search && (
              <Link to="/record" className="btn btn-primary font-bold">
                Start recording
              </Link>
            )
          }
        />
      ) : null}
    </div>
  );
}
