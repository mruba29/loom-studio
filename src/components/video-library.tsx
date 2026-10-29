import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import { filterAndSort, type SortKey, type Video } from "@/lib/videos";
import { EmptyState, VideoGrid } from "./video-card";

export function VideoLibrary({
  title,
  subtitle,
  videos,
  emptyText,
}: {
  title: string;
  subtitle: string;
  videos: Video[];
  emptyText: string;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const list = filterAndSort(videos, q, sort);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            className="input-field pl-9"
            placeholder="Search videos…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:w-48"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title A–Z</option>
          <option value="duration">Longest first</option>
        </select>
      </div>
      {list.length ? (
        <VideoGrid videos={list} />
      ) : (
        <EmptyState
          title={q ? "No matches" : "Nothing here yet"}
          text={q ? `No videos match "${q}".` : emptyText}
          action={
            !q && (
              <Link to="/record" className="btn btn-primary">
                Start recording
              </Link>
            )
          }
        />
      )}
    </div>
  );
}
