import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  Save,
  Trash2,
  Sliders,
  Scissors,
  Check,
  Tag,
  Globe,
  Lock,
  EyeOff,
  Image,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { formatDuration } from "@/lib/videos";

export const Route = createFileRoute("/_shell/videos/$videoId/edit")({
  head: () => ({
    meta: [
      { title: "Edit Video Details — Loom Studio" },
      {
        name: "description",
        content: "Update video metadata, visibility, tags, and trim boundaries.",
      },
    ],
  }),
  component: VideoEditPage,
});

function VideoEditPage() {
  const { videoId } = Route.useParams();
  const { videos, updateVideo, remove } = useVideos();
  const nav = useNavigate();

  const video = videos.find((v) => v.id === videoId);

  const [title, setTitle] = useState(video?.title || "");
  const [description, setDescription] = useState(video?.description || "");
  const [visibility, setVisibility] = useState<"public" | "unlisted" | "private">(
    video?.visibility || "public",
  );
  const [category, setCategory] = useState(video?.category || "Product Walkthroughs");
  const [tags, setTags] = useState<string[]>(video?.tags || ["Demo", "Q3"]);
  const [tagInput, setTagInput] = useState("");
  const [selectedHue, setSelectedHue] = useState<number>(video?.hue || 268);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(video?.durationSec || 120);
  const [savedToast, setSavedToast] = useState(false);

  if (!video) {
    return (
      <div className="p-12 text-center space-y-3">
        <h2 className="text-xl font-bold">Video not found</h2>
        <Link to="/videos" className="btn btn-primary text-xs">
          Return to My Videos
        </Link>
      </div>
    );
  }

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && tagInput.trim()) {
      e.preventDefault();
      if (!tags.includes(tagInput.trim())) {
        setTags([...tags, tagInput.trim()]);
      }
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateVideo(video.id, {
      title: title.trim() || video.title,
      description: description.trim(),
      visibility,
      category,
      tags,
      hue: selectedHue,
      durationSec: Math.max(1, trimEnd - trimStart),
    });
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      nav({ to: "/videos/$videoId", params: { videoId: video.id } });
    }, 900);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header & Back Link */}
      <div className="flex items-center justify-between">
        <Link
          to="/videos/$videoId"
          params={{ videoId: video.id }}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Player
        </Link>
        <span className="text-xs text-muted-foreground">ID: {video.id}</span>
      </div>

      <div>
        <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
          Edit Video Details
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Configure video title, access permissions, tags, and trim boundaries.
        </p>
      </div>

      {savedToast && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 border border-emerald-300 p-3 text-xs font-bold text-emerald-700 animate-in fade-in duration-150">
          <Check className="h-4 w-4" />
          <span>Changes saved successfully! Redirecting to player…</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Core Metadata Card */}
        <section className="rounded-3xl border bg-card p-6 shadow-card space-y-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <Sliders className="h-4 w-4 text-primary" />
            Basic Metadata
          </h2>

          <label className="block space-y-1.5 text-xs font-semibold">
            <span>Video Title</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field text-sm"
              placeholder="e.g. Q3 Roadmap Review"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-semibold">
            <span>Description (Markdown supported)</span>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field text-xs font-sans leading-relaxed"
              placeholder="Provide background context, notes, and links for this recording…"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-xs font-semibold">
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-field text-xs py-2"
              >
                <option>Product Walkthroughs</option>
                <option>Engineering & Code</option>
                <option>Design Reviews</option>
                <option>Bug Reports</option>
                <option>Company Updates</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-xs font-semibold">
              <span>Visibility & Access</span>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as "public" | "unlisted" | "private")}
                className="input-field text-xs py-2"
              >
                <option value="public">Public — Anyone with link can view</option>
                <option value="unlisted">Unlisted — Hidden from portal search</option>
                <option value="private">Private — Only you can view</option>
              </select>
            </label>
          </div>

          {/* Tags manager */}
          <div className="space-y-2">
            <span className="text-xs font-semibold">Tags</span>
            <div className="flex flex-wrap gap-2 items-center">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                >
                  <Tag className="h-3 w-3" />
                  {t}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(t)}
                    className="ml-1 hover:text-destructive"
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                type="text"
                placeholder="Type tag & press Enter…"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                className="input-field text-xs py-1 w-44"
              />
            </div>
          </div>
        </section>

        {/* Thumbnail Picker Section */}
        <section className="rounded-3xl border bg-card p-6 shadow-card space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <Image className="h-4 w-4 text-primary" />
            Cover Thumbnail
          </h2>
          <p className="text-xs text-muted-foreground">
            Select a generative color scheme for the preview frame:
          </p>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
            {[268, 295, 230, 200, 320, 160].map((hue) => (
              <button
                key={hue}
                type="button"
                onClick={() => setSelectedHue(hue)}
                className={`relative aspect-video rounded-xl transition overflow-hidden border-2 ${
                  selectedHue === hue
                    ? "border-primary ring-2 ring-primary/40"
                    : "border-transparent"
                }`}
                style={{
                  background: `linear-gradient(135deg, oklch(0.60 0.18 ${hue}), oklch(0.42 0.22 ${hue + 30}))`,
                }}
              >
                {selectedHue === hue && (
                  <div className="absolute inset-0 grid place-items-center bg-black/30 text-white">
                    <Check className="h-4 w-4" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Video Trimmer Preview Section */}
        <section className="rounded-3xl border bg-card p-6 shadow-card space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <Scissors className="h-4 w-4 text-primary" />
            Trim Boundaries (UI Preview)
          </h2>
          <p className="text-xs text-muted-foreground">
            Adjust the start and end handles to trim dead air before and after your presentation:
          </p>

          <div className="rounded-2xl bg-muted/40 p-4 border space-y-3">
            <div className="flex items-center justify-between text-xs font-mono font-bold">
              <span>Start: {formatDuration(trimStart)}</span>
              <span>Trimmed Length: {formatDuration(Math.max(1, trimEnd - trimStart))}</span>
              <span>End: {formatDuration(trimEnd)}</span>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={Math.max(1, trimEnd - 1)}
                value={trimStart}
                onChange={(e) => setTrimStart(Number(e.target.value))}
                className="w-full accent-primary h-2 cursor-pointer"
              />
              <input
                type="range"
                min={trimStart + 1}
                max={video.durationSec || 120}
                value={trimEnd}
                onChange={(e) => setTrimEnd(Number(e.target.value))}
                className="w-full accent-primary h-2 cursor-pointer"
              />
            </div>
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => {
              if (confirm(`Permanently delete "${video.title}"?`)) {
                remove(video.id);
                nav({ to: "/videos" });
              }
            }}
            className="btn btn-ghost text-xs text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" /> Delete Video
          </button>

          <div className="flex gap-3">
            <Link
              to="/videos/$videoId"
              params={{ videoId: video.id }}
              className="btn btn-outline text-xs font-semibold"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="btn btn-primary px-6 py-2.5 text-xs font-bold shadow-glow"
            >
              <Save className="h-4 w-4" /> Save Changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
