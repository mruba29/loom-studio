import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Download, Link2, Star, Trash2, Info, Check } from "lucide-react";
import { useState } from "react";
import { useVideos } from "@/lib/video-store";
import { formatDate, formatDuration } from "@/lib/videos";
import { EmptyState, Thumbnail } from "@/components/video-card";

export const Route = createFileRoute("/_shell/videos/$videoId")({
  head: () => ({
    meta: [
      { title: "Watch video — LoomClone" },
      { name: "description", content: "Watch, download and share this recording." },
      { property: "og:title", content: "Watch video — LoomClone" },
      { property: "og:description", content: "Watch, download and share this recording." },
    ],
  }),
  component: Player,
});

function Player() {
  const { videoId } = Route.useParams();
  const { videos, toggleFavorite, remove } = useVideos();
  const nav = useNavigate();
  const [copied, setCopied] = useState(false);
  const video = videos.find((v) => v.id === videoId);

  if (!video)
    return <EmptyState title="Video not found" text="It may have been deleted, or it was a local recording from a previous session." action={<Link to="/videos" className="btn btn-primary">Back to My Videos</Link>} />;

  const ext = video.mimeType?.includes("mp4") ? "mp4" : "webm";
  const copyLink = async () => {
    await navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      <Link to="/videos" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> My Videos
      </Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {video.blobUrl ? (
            <video src={video.blobUrl} controls className="aspect-video w-full rounded-2xl bg-foreground" />
          ) : (
            <div className="relative">
              <Thumbnail video={video} />
              <div className="absolute inset-x-0 bottom-0 m-3 rounded-xl bg-background/95 p-3 text-sm">
                Sample video for UI preview — there is no media file to play.
              </div>
            </div>
          )}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-xl font-bold sm:text-2xl">{video.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{formatDate(video.createdAt)} · {formatDuration(video.durationSec)}</p>
            </div>
            <button onClick={() => toggleFavorite(video.id)} className="btn btn-outline shrink-0">
              <Star className={`h-4 w-4 ${video.favorite ? "fill-current text-primary" : ""}`} /> {video.favorite ? "Favorited" : "Favorite"}
            </button>
          </div>
        </div>
        <aside className="h-fit space-y-4 rounded-2xl border bg-card p-5 shadow-card">
          <h2 className="font-bold">Share</h2>
          <div className="flex gap-2">
            <input readOnly className="input-field min-w-0 text-xs" value={typeof window !== "undefined" ? window.location.href : ""} />
            <button onClick={copyLink} className="btn btn-primary shrink-0">
              {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />} {copied ? "Copied" : "Share Link"}
            </button>
          </div>
          <p className="flex gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            <Info className="h-4 w-4 shrink-0" />
            Public sharing needs cloud storage, which isn't connected yet. This link only works in your own browser.
          </p>
          {video.blobUrl ? (
            <a href={video.blobUrl} download={`${video.title}.${ext}`} className="btn btn-outline w-full">
              <Download className="h-4 w-4" /> Download
            </a>
          ) : (
            <button disabled className="btn btn-outline w-full"><Download className="h-4 w-4" /> Download (no file)</button>
          )}
          <button
            onClick={() => { if (confirm("Delete this video?")) { remove(video.id); nav({ to: "/videos" }); } }}
            className="btn btn-ghost w-full text-destructive"
          >
            <Trash2 className="h-4 w-4" /> Delete video
          </button>
        </aside>
      </div>
    </div>
  );
}
