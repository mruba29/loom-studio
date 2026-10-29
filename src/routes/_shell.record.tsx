import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Monitor,
  Camera,
  Mic,
  MicOff,
  Pause,
  Play,
  Square,
  Circle,
  Download,
  UploadCloud,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Sliders,
  Shield,
  Loader2,
  Lock,
  Globe,
  EyeOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRecorder, type SourceMode } from "@/lib/use-recorder";
import { useVideos } from "@/lib/video-store";
import { formatDuration } from "@/lib/videos";

export const Route = createFileRoute("/_shell/record")({
  head: () => ({
    meta: [
      { title: "Recording Studio — Loom Studio" },
      { name: "description", content: "High-definition browser screen and camera recorder." },
    ],
  }),
  component: StudioPage,
});

const modes: { id: SourceMode; label: string; icon: typeof Monitor; desc: string }[] = [
  {
    id: "screen-camera",
    label: "Screen + Camera",
    icon: Monitor,
    desc: "Screen capture with composited circular webcam bubble",
  },
  {
    id: "screen",
    label: "Screen only",
    icon: Monitor,
    desc: "Record entire screen, window, or tab",
  },
  {
    id: "camera",
    label: "Camera only",
    icon: Camera,
    desc: "Record personal webcam video message",
  },
];

function StudioPage() {
  const r = useRecorder();
  const { uploadVideoFile, user } = useVideos();
  const nav = useNavigate();

  const [mode, setMode] = useState<SourceMode>("screen-camera");
  const [mic, setMic] = useState(true);
  const [title, setTitle] = useState("Product Walkthrough & Demo");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Product Walkthroughs");
  const [visibility, setVisibility] = useState<"public" | "unlisted" | "private">("public");
  const [quality, setQuality] = useState("1080p");
  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [countdownVal, setCountdownVal] = useState<number | null>(null);

  // Upload to CMS state
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedVideoId, setUploadedVideoId] = useState<string | null>(null);

  const camRef = useRef<HTMLVideoElement>(null);
  const busy = r.status === "recording" || r.status === "paused";
  const wantsCam = mode !== "screen";

  useEffect(() => {
    if (camRef.current) camRef.current.srcObject = r.cameraStream;
  }, [r.cameraStream]);

  useEffect(() => {
    if (!wantsCam) r.disableCameraPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsCam]);

  const initiateRecording = () => {
    setUploadError(null);
    setUploadedVideoId(null);
    if (countdownEnabled) {
      setCountdownVal(3);
      const timer = setInterval(() => {
        setCountdownVal((v) => {
          if (v === null || v <= 1) {
            clearInterval(timer);
            setCountdownVal(null);
            r.start(mode, mic);
            return null;
          }
          return v - 1;
        });
      }, 900);
    } else {
      r.start(mode, mic);
    }
  };

  /**
   * Upload actual recorded blob to backend storage & database with real progress
   */
  const handleUploadToCms = async () => {
    if (!r.result?.blob) return;

    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      const ext = r.result.mimeType.includes("mp4") ? "mp4" : "webm";
      const filename = `${(title.trim() || "recording").toLowerCase().replace(/[^a-z0-9_-]/g, "_")}.${ext}`;

      const savedVideo = await uploadVideoFile(
        r.result.blob,
        {
          title: title.trim() || "Untitled recording",
          description: description.trim() || "Recorded with Loom Studio in-browser studio.",
          category,
          durationSec: r.result.durationSec,
          visibility,
          status: "Published",
          filename,
        },
        (percent) => {
          setUploadProgress(percent);
        }
      );

      setUploadedVideoId(savedVideo.id);
      r.disableCameraPreview();

      // Short delay for user to see 100% completion before navigating
      setTimeout(() => {
        nav({ to: "/videos/$videoId", params: { videoId: savedVideo.id } });
      }, 700);
    } catch (err) {
      console.error("CMS upload failed:", err);
      setUploadError(err instanceof Error ? err.message : "Failed to upload recording to CMS storage");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-foreground">
            Recording Studio
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Capture crystal-clear video and audio directly in your browser with zero plugins.
          </p>
        </div>

        {/* Live Audio & Device indicator */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Permission badges */}
          <div className="flex items-center gap-1.5 rounded-xl border bg-card px-2.5 py-1 text-xs font-semibold shadow-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                r.permissions.camera === "granted"
                  ? "bg-emerald-500"
                  : r.permissions.camera === "denied"
                  ? "bg-destructive"
                  : "bg-amber-500"
              }`}
            />
            <span className="text-[11px] text-muted-foreground">Cam: {r.permissions.camera}</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border bg-card px-2.5 py-1 text-xs font-semibold shadow-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                mic ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground"
              }`}
            />
            <span className="text-[11px]">Mic: {mic ? "Active" : "Muted"}</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border bg-card px-2.5 py-1 text-xs font-semibold shadow-xs">
            <Sliders className="h-3.5 w-3.5 text-primary" />
            <span className="text-[11px]">{quality}</span>
          </div>
        </div>
      </div>

      {r.error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Recording Error</p>
            <p className="text-xs mt-0.5">{r.error}</p>
          </div>
        </div>
      )}

      {/* Main Studio Workspace Grid */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Stage / Video Canvas Monitor */}
        <div className="relative grid aspect-video place-items-center overflow-hidden rounded-3xl border bg-black shadow-2xl">
          {/* Active Countdown Overlay */}
          {countdownVal !== null && (
            <div className="absolute inset-0 z-40 grid place-items-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
              <div className="text-center space-y-2">
                <span className="text-8xl font-black text-white animate-pulse">{countdownVal}</span>
                <p className="text-sm uppercase tracking-widest text-primary font-bold">
                  Get Ready to Record…
                </p>
              </div>
            </div>
          )}

          {r.status === "stopped" && r.result ? (
            <video src={r.result.url} controls className="h-full w-full object-contain" />
          ) : (
            <div className="text-center text-white/70 p-6 space-y-3">
              <Monitor className="mx-auto h-14 w-14 text-white/40" />
              <div>
                <p className="text-base font-bold text-white">
                  {busy ? "Recording in progress…" : "Recording Monitor Ready"}
                </p>
                <p className="text-xs text-white/60 max-w-sm mx-auto mt-1">
                  {busy
                    ? "Your screen and audio stream are actively being captured."
                    : "Select your input mode on the right panel and hit 'Start recording'."}
                </p>
              </div>
            </div>
          )}

          {/* Live Recording Badge with Pulsing Dot */}
          {busy && (
            <div className="absolute left-5 top-5 flex items-center gap-2.5 rounded-full bg-black/75 px-3.5 py-1.5 text-xs font-mono font-bold text-white backdrop-blur-md border border-white/20">
              <span
                className={`h-2.5 w-2.5 rounded-full bg-recording ${
                  r.status === "recording" ? "animate-ping" : ""
                }`}
              />
              <span>{formatDuration(r.elapsed)}</span>
              {r.status === "paused" && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] text-amber-300">
                  PAUSED
                </span>
              )}
            </div>
          )}

          {/* Floating Live Webcam Bubble */}
          {r.cameraStream && r.status !== "stopped" && (
            <div className="absolute bottom-5 right-5 group">
              <video
                ref={camRef}
                autoPlay
                muted
                playsInline
                className="h-28 w-28 sm:h-36 sm:w-36 rounded-full border-4 border-primary object-cover shadow-2xl ring-4 ring-black/40"
              />
              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white opacity-0 group-hover:opacity-100 transition">
                Webcam
              </span>
            </div>
          )}
        </div>

        {/* Right Settings & Controls Sidebar */}
        <div className="space-y-5 rounded-3xl border bg-card p-6 shadow-card flex flex-col justify-between">
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Capture Source
              </p>
              <div className="grid gap-2">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    disabled={busy || (m.id !== "camera" && !r.permissions.screenSupported)}
                    onClick={() => setMode(m.id)}
                    className={`btn justify-start text-left p-3 rounded-xl transition ${
                      mode === m.id
                        ? "bg-accent text-accent-foreground font-bold shadow-xs border border-primary/20"
                        : "btn-outline font-medium"
                    }`}
                  >
                    <m.icon className="h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-none">{m.label}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{m.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Device Toggles */}
            <div className="space-y-2 border-t pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Audio & Video Devices
              </p>
              {wantsCam && (
                <button
                  disabled={busy}
                  onClick={() =>
                    r.cameraStream ? r.disableCameraPreview() : r.enableCameraPreview()
                  }
                  className="btn btn-outline w-full justify-start text-xs font-semibold"
                >
                  <Camera className="h-4 w-4 text-primary" />
                  <span>{r.cameraStream ? "Hide camera preview" : "Enable camera preview"}</span>
                </button>
              )}
              <button
                disabled={busy}
                onClick={() => setMic((m) => !m)}
                className="btn btn-outline w-full justify-start text-xs font-semibold"
              >
                {mic ? (
                  <Mic className="h-4 w-4 text-emerald-600" />
                ) : (
                  <MicOff className="h-4 w-4 text-destructive" />
                )}
                <span>Microphone: {mic ? "Unmuted" : "Muted"}</span>
              </button>
            </div>

            {/* Preferences */}
            <div className="space-y-2 border-t pt-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Recording Resolution
              </label>
              <select
                disabled={busy}
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                className="input-field text-xs py-1.5"
              >
                <option value="1080p">1080p (Full HD 60fps)</option>
                <option value="720p">720p (HD 30fps)</option>
                <option value="4K">4K (Ultra HD 60fps)</option>
              </select>

              <label className="flex items-center gap-2 pt-1 text-xs text-muted-foreground font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={countdownEnabled}
                  onChange={(e) => setCountdownEnabled(e.target.checked)}
                  disabled={busy}
                  className="rounded border-input accent-primary h-3.5 w-3.5"
                />
                <span>Show 3-second countdown timer</span>
              </label>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="border-t pt-5">
            {r.status === "idle" && (
              <button
                onClick={initiateRecording}
                className="btn btn-danger w-full py-3.5 text-sm font-bold shadow-glow"
              >
                <Circle className="h-4 w-4 fill-current animate-pulse" />
                <span>Start recording</span>
              </button>
            )}

            {busy && (
              <div className="grid grid-cols-2 gap-2">
                {r.status === "recording" ? (
                  <button onClick={r.pause} className="btn btn-outline font-semibold">
                    <Pause className="h-4 w-4" /> Pause
                  </button>
                ) : (
                  <button onClick={r.resume} className="btn btn-outline font-semibold">
                    <Play className="h-4 w-4" /> Resume
                  </button>
                )}
                <button onClick={r.stop} className="btn btn-danger font-bold">
                  <Square className="h-4 w-4 fill-current" /> Stop
                </button>
              </div>
            )}

            {/* Review & Upload to CMS State */}
            {r.status === "stopped" && r.result && (
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-muted-foreground">Title</span>
                  <input
                    disabled={uploading}
                    className="input-field text-xs"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Recording title"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-muted-foreground">Description</span>
                  <textarea
                    disabled={uploading}
                    className="input-field text-xs h-16 resize-none"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description of this recording…"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Category</span>
                    <select
                      disabled={uploading}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="input-field text-xs py-1"
                    >
                      <option>Product Walkthroughs</option>
                      <option>Engineering & Code</option>
                      <option>Design Reviews</option>
                      <option>Bug Reports</option>
                      <option>Company Updates</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Access</span>
                    <select
                      disabled={uploading}
                      value={visibility}
                      onChange={(e) =>
                        setVisibility(e.target.value as "public" | "unlisted" | "private")
                      }
                      className="input-field text-xs py-1"
                    >
                      <option value="public">Public</option>
                      <option value="unlisted">Unlisted</option>
                      <option value="private">Private</option>
                    </select>
                  </div>
                </div>

                {/* Upload Progress Bar */}
                {uploading && (
                  <div className="space-y-1.5 rounded-xl border bg-muted/30 p-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-foreground">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        <span>Uploading to CMS Storage…</span>
                      </span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-primary transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Upload Error Alert with Retry */}
                {uploadError && (
                  <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive space-y-1.5">
                    <p className="font-bold flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" /> Upload Failed
                    </p>
                    <p className="text-[11px]">{uploadError}</p>
                    <button
                      onClick={handleUploadToCms}
                      className="btn btn-outline text-xs py-1 w-full font-bold border-destructive/30 hover:bg-destructive/20"
                    >
                      Retry Upload
                    </button>
                  </div>
                )}

                {/* Upload Success Alert */}
                {uploadedVideoId && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    <span>Upload complete! Saved to CMS & My Videos.</span>
                  </div>
                )}

                {!uploadedVideoId && (
                  <button
                    disabled={uploading}
                    onClick={handleUploadToCms}
                    className="btn btn-primary w-full py-2.5 font-bold shadow-glow"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Uploading ({uploadProgress}%)
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4" /> Upload to CMS
                      </>
                    )}
                  </button>
                )}

                <a
                  href={r.result.url}
                  download={`${title || "recording"}.${r.result.mimeType.includes("mp4") ? "mp4" : "webm"}`}
                  className="btn btn-outline w-full py-2 text-xs font-semibold"
                >
                  <Download className="h-4 w-4" /> Download local copy
                </a>

                <button
                  disabled={uploading}
                  onClick={r.reset}
                  className="btn btn-ghost w-full py-1.5 text-xs text-muted-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Discard & record again
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
