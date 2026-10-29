import { Link } from "@tanstack/react-router";
import { MoreVertical, Star, Pencil, Trash2, Play, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDate, formatDuration, type Video } from "@/lib/videos";
import { useVideos } from "@/lib/video-store";

export function Thumbnail({ video, className = "" }: { video: Video; className?: string }) {
  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-xl ${className}`}
      style={{
        background: `linear-gradient(135deg, oklch(0.62 0.18 ${video.hue}), oklch(0.45 0.2 ${video.hue + 30}))`,
      }}
    >
      {(video.blobUrl || video.playbackUrl || (video.storageKey && !video.isSample)) && (
        <video
          src={video.blobUrl || video.playbackUrl || `/api/videos/${video.id}/playback`}
          muted
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover opacity-90"
        />
      )}
      <div className="absolute inset-0 grid place-items-center">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-background/90 text-primary shadow-card">
          <Play className="h-5 w-5 fill-current" />
        </span>
      </div>
      {video.isSample && (
        <span className="absolute left-2 top-2 rounded-md bg-background/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-foreground">
          Sample
        </span>
      )}
      <span className="absolute bottom-2 right-2 rounded-md bg-overlay px-2 py-0.5 text-xs font-semibold text-primary-foreground">
        {formatDuration(video.durationSec)}
      </span>
    </div>
  );
}

export function VideoCard({ video }: { video: Video }) {
  const { rename, toggleFavorite, remove } = useVideos();
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(video.title);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) =>
      ref.current && !ref.current.contains(e.target as Node) && setMenu(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const save = () => {
    if (title.trim()) rename(video.id, title.trim());
    else setTitle(video.title);
    setEditing(false);
  };

  return (
    <div className="group rounded-2xl border bg-card p-3 shadow-card transition hover:-translate-y-0.5">
      <Link to="/videos/$videoId" params={{ videoId: video.id }}>
        <Thumbnail video={video} />
      </Link>
      <div className="mt-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              autoFocus
              className="input-field py-1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={save}
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
          ) : (
            <Link
              to="/videos/$videoId"
              params={{ videoId: video.id }}
              className="block truncate font-semibold hover:text-primary"
            >
              {video.title}
            </Link>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(video.createdAt)}</p>
        </div>
        <button
          onClick={() => toggleFavorite(video.id)}
          className="btn btn-ghost p-1.5"
          aria-label="Toggle favorite"
        >
          <Star className={`h-4 w-4 ${video.favorite ? "fill-current text-primary" : ""}`} />
        </button>
        <div className="relative" ref={ref}>
          <button
            onClick={() => setMenu((m) => !m)}
            className="btn btn-ghost p-1.5"
            aria-label="Video actions"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
          {menu && (
            <div className="absolute right-0 z-20 mt-1 w-44 rounded-xl border bg-card p-1 shadow-card">
              <Link
                to="/videos/$videoId"
                params={{ videoId: video.id }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
              >
                <Share2 className="h-4 w-4" /> Open & share
              </Link>
              <button
                onClick={() => {
                  setEditing(true);
                  setMenu(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
              >
                <Pencil className="h-4 w-4" /> Rename
              </button>
              <button
                onClick={() => confirm(`Delete "${video.title}"?`) && remove(video.id)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-muted"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <Play className="h-6 w-6" />
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function VideoGrid({ videos }: { videos: Video[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {videos.map((v) => (
        <VideoCard key={v.id} video={v} />
      ))}
    </div>
  );
}
