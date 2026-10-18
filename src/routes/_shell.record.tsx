import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Monitor, Camera, Mic, MicOff, Pause, Play, Square, Circle, Download, Save, RotateCcw, AlertCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRecorder, type SourceMode } from "@/lib/use-recorder";
import { useVideos } from "@/lib/video-store";
import { formatDuration } from "@/lib/videos";

export const Route = createFileRoute("/_shell/record")({
  head: () => ({
    meta: [
      { title: "Recording Studio — LoomClone" },
      { name: "description", content: "Record your screen, camera and microphone." },
      { property: "og:title", content: "Recording Studio — LoomClone" },
      { property: "og:description", content: "Record your screen, camera and microphone." },
    ],
  }),
  component: Studio,
});

const modes: { id: SourceMode; label: string; icon: typeof Monitor }[] = [
  { id: "screen-camera", label: "Screen + Cam", icon: Monitor },
  { id: "screen", label: "Screen only", icon: Monitor },
  { id: "camera", label: "Camera only", icon: Camera },
];

function Studio() {
  const r = useRecorder();
  const { addVideo } = useVideos();
  const nav = useNavigate();
  const [mode, setMode] = useState<SourceMode>("screen-camera");
  const [mic, setMic] = useState(true);
  const [title, setTitle] = useState("Untitled recording");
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

  const save = () => {
    if (!r.result) return;
    const id = `rec-${Date.now()}`;
    addVideo({ id, title: title.trim() || "Untitled recording", durationSec: r.result.durationSec, createdAt: new Date().toISOString(), favorite: false, shared: false, isSample: false, blobUrl: r.result.url, mimeType: r.result.mimeType, hue: 268 });
    r.disableCameraPreview();
    nav({ to: "/videos/$videoId", params: { videoId: id } });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Recording Studio</h1>
        <p className="mt-1 text-sm text-muted-foreground">Recordings stay in this browser tab until you download them.</p>
      </div>

      {r.error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {r.error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="relative grid aspect-video place-items-center overflow-hidden rounded-2xl border bg-foreground">
          {r.status === "stopped" && r.result ? (
            <video src={r.result.url} controls className="h-full w-full" />
          ) : (
            <div className="text-center text-primary-foreground/70">
              <Monitor className="mx-auto h-10 w-10" />
              <p className="mt-2 text-sm">{busy ? "Recording your selected source…" : "Your recording preview appears here"}</p>
            </div>
          )}
          {busy && (
            <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-background px-3 py-1.5 text-sm font-bold">
              <span className={`h-2.5 w-2.5 rounded-full bg-recording ${r.status === "recording" ? "animate-pulse" : ""}`} />
              {formatDuration(r.elapsed)} {r.status === "paused" && <span className="text-muted-foreground">Paused</span>}
            </div>
          )}
          {r.cameraStream && r.status !== "stopped" && (
            <video ref={camRef} autoPlay muted playsInline className="absolute bottom-4 right-4 h-28 w-28 rounded-full border-4 border-background object-cover sm:h-36 sm:w-36" />
          )}
        </div>

        <div className="space-y-5 rounded-2xl border bg-card p-5 shadow-card">
          <div>
            <p className="mb-2 text-sm font-semibold">Source</p>
            <div className="grid gap-2">
              {modes.map((m) => (
                <button key={m.id} disabled={busy} onClick={() => setMode(m.id)} className={`btn justify-start ${mode === m.id ? "bg-accent text-accent-foreground" : "btn-outline"}`}>
                  <m.icon className="h-4 w-4" /> {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            {wantsCam && (
              <button disabled={busy} onClick={() => (r.cameraStream ? r.disableCameraPreview() : r.enableCameraPreview())} className="btn btn-outline justify-start">
                <Camera className="h-4 w-4" /> {r.cameraStream ? "Hide webcam preview" : "Show webcam preview"}
              </button>
            )}
            <button disabled={busy} onClick={() => setMic((m) => !m)} className="btn btn-outline justify-start">
              {mic ? <Mic className="h-4 w-4 text-primary" /> : <MicOff className="h-4 w-4" />} Microphone {mic ? "on" : "off"}
            </button>
          </div>

          <div className="border-t pt-5">
            {r.status === "idle" && (
              <button onClick={() => r.start(mode, mic)} className="btn btn-danger w-full py-3">
                <Circle className="h-4 w-4 fill-current" /> Start recording
              </button>
            )}
            {busy && (
              <div className="grid grid-cols-2 gap-2">
                {r.status === "recording" ? (
                  <button onClick={r.pause} className="btn btn-outline"><Pause className="h-4 w-4" /> Pause</button>
                ) : (
                  <button onClick={r.resume} className="btn btn-outline"><Play className="h-4 w-4" /> Resume</button>
                )}
                <button onClick={r.stop} className="btn btn-danger"><Square className="h-4 w-4 fill-current" /> Stop</button>
              </div>
            )}
            {r.status === "stopped" && r.result && (
              <div className="space-y-3">
                <input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Video title" />
                <button onClick={save} className="btn btn-primary w-full"><Save className="h-4 w-4" /> Save to library</button>
                <a href={r.result.url} download={`${title || "recording"}.${r.result.mimeType.includes("mp4") ? "mp4" : "webm"}`} className="btn btn-outline w-full">
                  <Download className="h-4 w-4" /> Download
                </a>
                <button onClick={r.reset} className="btn btn-ghost w-full"><RotateCcw className="h-4 w-4" /> Discard & record again</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
