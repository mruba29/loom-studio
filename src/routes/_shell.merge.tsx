import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Combine,
  Upload,
  Play,
  Square,
  ArrowUp,
  ArrowDown,
  Trash2,
  GripVertical,
  Download,
  UploadCloud,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Film,
  Plus,
} from "lucide-react";
import {
  mergeVideoClips,
  reorderClips,
  type MergeClip,
  type MergedVideoResult,
  type MergeProgress,
} from "@/lib/video-merger";
import { useVideos } from "@/lib/video-store";
import { formatDuration } from "@/lib/videos";

export const Route = createFileRoute("/_shell/merge")({
  head: () => ({
    meta: [
      { title: "Video Merge Utility — Loom Studio" },
      {
        name: "description",
        content: "Combine multiple videos into one playable recording and save to CMS.",
      },
    ],
  }),
  component: VideoMergePage,
});

function readLocalVideoDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      const d = Number.isFinite(v.duration) && v.duration > 0 ? Math.round(v.duration) : 10;
      v.src = "";
      resolve(d);
    };
    v.onerror = () => {
      v.src = "";
      resolve(10);
    };
    v.src = url;
  });
}

function VideoMergePage() {
  const { videos, user, uploadVideoFile } = useVideos();
  const nav = useNavigate();

  const [sequence, setSequence] = useState<MergeClip[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Sequence preview state
  const [previewingSeq, setPreviewingSeq] = useState(false);
  const [previewClipIdx, setPreviewClipIdx] = useState(0);

  // Merge processing state
  const [resolution, setResolution] = useState<"720p" | "1080p">("1080p");
  const [merging, setMerging] = useState(false);
  const [mergeProgress, setMergeProgress] = useState<MergeProgress | null>(null);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [mergedResult, setMergedResult] = useState<MergedVideoResult | null>(null);

  // Save to CMS state
  const [outputTitle, setOutputTitle] = useState("Merged Video Compilation");
  const [outputCategory, setOutputCategory] = useState("Product Walkthroughs");
  const [outputVisibility, setOutputVisibility] = useState<"public" | "unlisted" | "private">(
    "public",
  );
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [savedVideoId, setSavedVideoId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const localObjectUrlsRef = useRef<string[]>([]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    const urls = localObjectUrlsRef.current;
    return () => {
      abortControllerRef.current?.abort();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Filter user's videos that have real playable media
  const myVideos = user
    ? videos.filter((v) => v.ownerId === user.id || v.author?.id === user.id)
    : videos;

  const playableCmsVideos = myVideos.filter(
    (v) => !v.isSample && (v.blobUrl || v.playbackUrl || v.storageKey),
  );

  const addCmsVideoToSequence = (v: (typeof videos)[number]) => {
    const src = v.blobUrl || v.playbackUrl || `/api/videos/${v.id}/playback`;
    const clip: MergeClip = {
      uid: `cms-${v.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: v.title,
      src,
      durationSec: v.durationSec || 10,
      sourceType: "cms",
      mimeType: v.mimeType,
    };
    setSequence((prev) => [...prev, clip]);
    setMergeError(null);
  };

  const handleLocalFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setMergeError(null);

    const added: MergeClip[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith("video/") && !/\.(mp4|webm|mov|mkv|ogg)$/i.test(file.name)) {
        setMergeError(`Skipped "${file.name}": not a supported video file.`);
        continue;
      }
      const url = URL.createObjectURL(file);
      localObjectUrlsRef.current.push(url);
      const dur = await readLocalVideoDuration(url);
      added.push({
        uid: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: file.name.replace(/\.[^/.]+$/, ""),
        src: url,
        durationSec: dur,
        sourceType: "local",
        mimeType: file.type || "video/webm",
      });
    }

    if (added.length > 0) {
      setSequence((prev) => [...prev, ...added]);
    }
  };

  const removeClip = (uid: string) => {
    setSequence((prev) => prev.filter((c) => c.uid !== uid));
  };

  const handleMove = (from: number, to: number) => {
    setSequence((prev) => reorderClips(prev, from, to));
  };

  const handleStartPreviewSequence = () => {
    if (sequence.length === 0) return;
    setPreviewClipIdx(0);
    setPreviewingSeq(true);
  };

  const handleMergeVideos = async () => {
    if (sequence.length < 2) {
      setMergeError("Select or upload at least 2 videos to merge.");
      return;
    }

    setPreviewingSeq(false);
    setMergeError(null);
    setUploadError(null);
    setSavedVideoId(null);
    if (mergedResult?.url) {
      URL.revokeObjectURL(mergedResult.url);
      setMergedResult(null);
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setMerging(true);
    setMergeProgress({
      percent: 0,
      currentClipIndex: 0,
      totalClips: sequence.length,
      currentClipTitle: sequence[0]?.title || "",
    });

    try {
      const result = await mergeVideoClips({
        clips: sequence,
        resolution,
        onProgress: (p) => setMergeProgress(p),
        signal: controller.signal,
      });
      setMergedResult(result);
    } catch (err) {
      setMergeError(err instanceof Error ? err.message : "Failed to merge videos.");
    } finally {
      setMerging(false);
      abortControllerRef.current = null;
    }
  };

  const handleSaveToCms = async () => {
    if (!mergedResult) return;
    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      const ext = mergedResult.mimeType.includes("mp4") ? "mp4" : "webm";
      const slug = (outputTitle.trim() || "merged-video")
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "_");
      const saved = await uploadVideoFile(
        mergedResult.blob,
        {
          title: outputTitle.trim() || "Merged Video",
          description: `Merged ${sequence.length} clips: ${sequence.map((c) => c.title).join(" + ")}`,
          category: outputCategory,
          durationSec: mergedResult.durationSec,
          visibility: outputVisibility,
          status: "Published",
          filename: `${slug}.${ext}`,
        },
        (pct) => setUploadProgress(pct),
      );

      setSavedVideoId(saved.id);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to save merged video to CMS.");
    } finally {
      setUploading(false);
    }
  };

  const totalSeqSec = sequence.reduce((acc, c) => acc + (c.durationSec || 0), 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-foreground">
            Video Merge Utility
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Combine multiple recordings or uploaded clips into one synchronized video file without
            modifying originals.
          </p>
        </div>

        <Link to="/videos" className="btn btn-outline text-xs font-semibold self-start">
          View My Videos
        </Link>
      </div>

      {mergeError && (
        <div className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Merge Processing Notice</p>
            <p className="mt-0.5">{mergeError}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Source Picker + Local File Upload + Ordered Sequence */}
        <div className="lg:col-span-5 space-y-5">
          {/* 1. Select from My Videos */}
          <section className="rounded-3xl border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                1. Add from My Videos
              </h2>
              <span className="text-[11px] text-muted-foreground">
                {playableCmsVideos.length} playable
              </span>
            </div>

            {playableCmsVideos.length === 0 ? (
              <p className="text-xs text-muted-foreground py-3">
                No recorded or uploaded videos found in My Videos yet. Record a video or upload
                local files below.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto divide-y pr-1">
                {playableCmsVideos.map((v) => (
                  <div key={v.id} className="flex items-center justify-between py-2 gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{v.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatDuration(v.durationSec)} · {v.mimeType || "video/webm"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={merging}
                      onClick={() => addCmsVideoToSequence(v)}
                      className="btn btn-outline py-1 px-2.5 text-[11px] shrink-0"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Upload Additional Local Video Files */}
          <section className="rounded-3xl border bg-card p-5 shadow-card space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              2. Upload Additional Clips
            </h2>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/*"
              onChange={(e) => handleLocalFiles(e.target.files)}
              className="hidden"
              disabled={merging}
            />
            <div
              onClick={() => !merging && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                if (!merging) setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFile(false);
                if (!merging) handleLocalFiles(e.dataTransfer.files);
              }}
              className={`rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition ${
                isDraggingFile
                  ? "border-primary bg-primary/10"
                  : "border-muted-foreground/30 bg-muted/20 hover:border-primary/60"
              }`}
            >
              <Upload className="mx-auto h-6 w-6 text-muted-foreground mb-1.5" />
              <p className="text-xs font-semibold">Drop video files here or click to browse</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Supports MP4, WebM, MOV, MKV
              </p>
            </div>
          </section>

          {/* 3. Ordered Merge Sequence (Drag & Drop Reorder) */}
          <section className="rounded-3xl border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                3. Merge Sequence ({sequence.length} clips · {formatDuration(totalSeqSec)})
              </h2>
              {sequence.length > 0 && !merging && (
                <button
                  type="button"
                  onClick={() => setSequence([])}
                  className="text-[11px] font-semibold text-destructive hover:underline"
                >
                  Clear All
                </button>
              )}
            </div>

            {sequence.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                Add at least 2 videos above to build your merge sequence.
              </p>
            ) : (
              <div className="space-y-2">
                {sequence.map((clip, idx) => (
                  <div
                    key={clip.uid}
                    draggable={!merging}
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        handleMove(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-2xl border bg-muted/20 p-2.5 transition ${
                      dragIndex === idx ? "opacity-50 border-primary" : "hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab shrink-0" />
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-primary/10 text-[11px] font-bold text-primary">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">{clip.title}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatDuration(clip.durationSec)} ·{" "}
                          {clip.sourceType === "cms" ? "CMS" : "Local File"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={merging || idx === 0}
                        onClick={() => handleMove(idx, idx - 1)}
                        className="btn btn-ghost p-1 disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={merging || idx === sequence.length - 1}
                        onClick={() => handleMove(idx, idx + 1)}
                        className="btn btn-ghost p-1 disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={merging}
                        onClick={() => removeClip(clip.uid)}
                        className="btn btn-ghost p-1 text-destructive"
                        title="Remove clip"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Sequence Preview, Merge Processing & CMS Save */}
        <div className="lg:col-span-7 space-y-5">
          {/* Preview / Result Stage */}
          <div className="relative aspect-video w-full overflow-hidden rounded-3xl border bg-zinc-950 shadow-2xl">
            {mergedResult ? (
              <video
                src={mergedResult.url}
                controls
                playsInline
                className="h-full w-full object-contain bg-black"
              />
            ) : previewingSeq && sequence[previewClipIdx] ? (
              <div className="relative h-full w-full bg-black">
                <video
                  key={sequence[previewClipIdx]?.uid}
                  src={sequence[previewClipIdx]?.src}
                  autoPlay
                  controls
                  playsInline
                  onEnded={() => {
                    if (previewClipIdx < sequence.length - 1) {
                      setPreviewClipIdx((i) => i + 1);
                    } else {
                      setPreviewingSeq(false);
                    }
                  }}
                  className="h-full w-full object-contain"
                />
                <div className="absolute left-4 top-4 rounded-full bg-black/75 px-3 py-1 text-xs font-bold text-white border border-white/20">
                  Previewing Clip {previewClipIdx + 1} / {sequence.length}:{" "}
                  {sequence[previewClipIdx]?.title}
                </div>
              </div>
            ) : (
              <div className="grid h-full w-full place-items-center p-6 text-center text-white/75">
                <div className="space-y-3 max-w-md">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/10">
                    <Film className="h-8 w-8 text-primary" />
                  </div>
                  <p className="text-base font-bold text-white">
                    {merging ? "Merging Videos…" : "Video Merge Preview"}
                  </p>
                  <p className="text-xs text-white/60">
                    {merging
                      ? `Encoding clip ${(mergeProgress?.currentClipIndex ?? 0) + 1} of ${sequence.length} (${mergeProgress?.percent ?? 0}%)`
                      : "Reorder your clips on the left, preview the sequence, then click Merge Videos."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Controls & Export Panel */}
          <div className="rounded-3xl border bg-card p-6 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">Output Quality:</span>
                <select
                  disabled={merging}
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as "720p" | "1080p")}
                  className="input-field py-1 text-xs w-36"
                >
                  <option value="1080p">1080p (Full HD)</option>
                  <option value="720p">720p (HD)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {previewingSeq ? (
                  <button
                    type="button"
                    onClick={() => setPreviewingSeq(false)}
                    className="btn btn-outline text-xs font-semibold"
                  >
                    <Square className="h-3.5 w-3.5" /> Stop Preview
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={sequence.length === 0 || merging}
                    onClick={handleStartPreviewSequence}
                    className="btn btn-outline text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5" /> Preview Sequence
                  </button>
                )}

                {merging ? (
                  <button
                    type="button"
                    onClick={() => abortControllerRef.current?.abort()}
                    className="btn btn-danger text-xs font-bold"
                  >
                    Cancel Merge
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={sequence.length < 2}
                    onClick={handleMergeVideos}
                    className="btn btn-primary text-xs font-bold shadow-glow"
                  >
                    <Combine className="h-4 w-4" /> Merge Videos
                  </button>
                )}
              </div>
            </div>

            {/* Real Merge Progress Bar */}
            {merging && mergeProgress && (
              <div className="space-y-1.5 rounded-2xl border bg-muted/30 p-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    <span>
                      Processing clip {mergeProgress.currentClipIndex + 1} of{" "}
                      {mergeProgress.totalClips}: {mergeProgress.currentClipTitle}
                    </span>
                  </span>
                  <span>{mergeProgress.percent}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{ width: `${mergeProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Merged Result Export & Save to CMS */}
            {mergedResult && (
              <div className="space-y-4 border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      Merged video ready! ({formatDuration(mergedResult.durationSec)} •{" "}
                      {(mergedResult.sizeBytes / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                  </span>
                  <a
                    href={mergedResult.url}
                    download={`${(outputTitle.trim() || "merged-video").toLowerCase().replace(/[^a-z0-9_-]/g, "_")}.${mergedResult.mimeType.includes("mp4") ? "mp4" : "webm"}`}
                    className="btn btn-outline py-1 px-3 text-xs bg-card text-foreground"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Combined File
                  </a>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Merged Video Title *</span>
                    <input
                      value={outputTitle}
                      onChange={(e) => setOutputTitle(e.target.value)}
                      className="input-field text-xs"
                      disabled={uploading}
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Category</span>
                    <select
                      value={outputCategory}
                      onChange={(e) => setOutputCategory(e.target.value)}
                      className="input-field text-xs py-1.5"
                      disabled={uploading}
                    >
                      <option>Product Walkthroughs</option>
                      <option>Engineering & Code</option>
                      <option>Design Reviews</option>
                      <option>Company Updates</option>
                    </select>
                  </label>
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Visibility</span>
                    <select
                      value={outputVisibility}
                      onChange={(e) =>
                        setOutputVisibility(e.target.value as "public" | "unlisted" | "private")
                      }
                      className="input-field text-xs py-1.5"
                      disabled={uploading}
                    >
                      <option value="public">Public</option>
                      <option value="unlisted">Unlisted</option>
                      <option value="private">Private</option>
                    </select>
                  </label>
                </div>

                {uploading && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Saving merged video to CMS & Google Sheets…</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadError && (
                  <p className="text-xs font-semibold text-destructive">{uploadError}</p>
                )}

                {savedVideoId ? (
                  <div className="flex items-center justify-between rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700">
                    <span>Saved to CMS, Google Sheets & My Videos!</span>
                    <button
                      type="button"
                      onClick={() =>
                        nav({ to: "/videos/$videoId", params: { videoId: savedVideoId } })
                      }
                      className="btn btn-primary py-1 px-3 text-xs"
                    >
                      Open Merged Video
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploading || !outputTitle.trim()}
                    onClick={handleSaveToCms}
                    className="btn btn-primary w-full py-2.5 text-xs font-bold shadow-glow"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Saving ({uploadProgress}%)
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4" /> Save Merged Video to CMS
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
