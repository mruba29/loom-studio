import { Link } from "@tanstack/react-router";
import { MoreVertical, Star, Pencil, Trash2, Play, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDate, formatDuration, type Video } from "@/lib/videos";
import { buildYouTubeThumbnailDataUrl } from "@/lib/thumbnails";
import { useVideos } from "@/lib/video-store";

export function Thumbnail({ video, className = "" }: { video: Video; className?: string }) {
  const hasRealMedia = Boolean(
    !video.isSample && (video.blobUrl || video.playbackUrl || video.storageKey),
  );
  const mediaSrc = video.blobUrl || video.playbackUrl || `/api/videos/${video.id}/playback`;
  const fallbackImg = video.thumbnailUrl || buildYouTubeThumbnailDataUrl(video);

  return (
    <div
      className={`group/thumb relative aspect-video overflow-hidden rounded-xl bg-slate-950 ${className}`}
    >
      <img
        src={fallbackImg}
        alt={video.title}
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover/thumb:scale-105 group-hover:scale-105"
      />
      {hasRealMedia && !video.thumbnailUrl && (
        <video
          src={`${mediaSrc}#t=0.5`}
          muted
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover/thumb:scale-105 group-hover:scale-105"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />
      <div className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-200 group-hover/thumb:opacity-100 group-hover:opacity-100">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-black/20 transition-transform duration-200 group-hover:scale-110">
          <Play className="ml-0.5 h-5 w-5 fill-current" />
        </span>
      </div>
      {video.isSample && (
        <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
          Sample
        </span>
      )}
      <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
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

  const creatorName = video.author?.name || "Ruba";
  const creatorInitial = creatorName.trim().slice(0, 1).toUpperCase() || "R";
  const viewsCount = video.views ?? 0;

  return (
    <div className="group rounded-2xl border bg-card p-3 shadow-card transition hover:-translate-y-0.5 hover:border-primary/40">
      <Link to="/videos/$videoId" params={{ videoId: video.id }}>
        <Thumbnail video={video} />
      </Link>
      <div className="mt-3 flex items-start gap-2.5">
        <div
          className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-gradient text-xs font-bold text-primary-foreground"
          title={creatorName}
        >
          {creatorInitial}
        </div>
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
              className="line-clamp-2 text-sm font-semibold leading-snug hover:text-primary"
            >
              {video.title}
            </Link>
          )}
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {creatorName} · {viewsCount} views · {formatDate(video.createdAt)}
          </p>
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
