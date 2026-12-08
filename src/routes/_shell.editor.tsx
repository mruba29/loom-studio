import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Scissors,
  Undo2,
  Redo2,
  Play,
  Pause,
  Download,
  UploadCloud,
  Film,
  Music,
  Type,
  Image as ImageIcon,
  Subtitles,
  Mic,
  Square,
  Volume2,
  RotateCw,
  Trash2,
  Plus,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Wand2,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { formatDuration } from "@/lib/videos";
import {
  computeProjectDuration,
  drawEditorOverlays,
  drawFrameWithTransforms,
  exportEditorProject,
  extractAudioAndWaveform,
  getCanvasDimensions,
  reorderVideoClips,
  splitVideoClipAtTime,
  trimVideoClip,
  type AspectRatioPreset,
  type AudioTrackClip,
  type EditorProjectState,
  type TextAnimationType,
  type TransitionType,
  type VideoFilterPreset,
  type VideoTrackClip,
} from "@/lib/video-editor-engine";

export const Route = createFileRoute("/_shell/editor")({
  head: () => ({
    meta: [
      { title: "Multitrack Video & Audio Editor — TRUSTGRID" },
      {
        name: "description",
        content:
          "Trim, split, crop, rotate, filter, add audio/voiceover/text/subtitles, and export combined video.",
      },
    ],
  }),
  component: VideoEditorPage,
});

function createDefaultProject(): EditorProjectState {
  return {
    title: "Edited Studio Project",
    aspectRatio: "16:9",
    videoClips: [],
    audioClips: [],
    imageTracks: [],
    textTracks: [],
    subtitleTracks: [],
  };
}

function VideoEditorPage() {
  const { videos, uploadVideoFile } = useVideos();
  const nav = useNavigate();

  const [history, setHistory] = useState<{
    past: EditorProjectState[];
    present: EditorProjectState;
    future: EditorProjectState[];
  }>({
    past: [],
    present: createDefaultProject(),
    future: [],
  });

  const project = history.present;
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedAudioId, setSelectedAudioId] = useState<string | null>(null);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Voiceover recording state
  const [recordingVo, setRecordingVo] = useState(false);
  const voRecorderRef = useRef<MediaRecorder | null>(null);
  const voChunksRef = useRef<Blob[]>([]);

  // Export & CMS save state
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedVideo, setExportedVideo] = useState<{
    blob: Blob;
    url: string;
    mimeType: string;
    durationSec: number;
  } | null>(null);
  const [savingToCms, setSavingToCms] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [extractedWavUrl, setExtractedWavUrl] = useState<string | null>(null);

  // Quick overlay inputs
  const [newText, setNewText] = useState("Key Highlight");
  const [newTextAnim, setNewTextAnim] = useState<TextAnimationType>("slide-up");
  const [newSubtitle, setNewSubtitle] = useState("");

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const loadedImgMapRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const pushState = (updater: (prev: EditorProjectState) => EditorProjectState) => {
    setHistory((h) => ({
      past: [...h.past.slice(-24), h.present],
      present: updater(h.present),
      future: [],
    }));
  };

  const undo = () => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1]!;
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future],
      };
    });
  };

  const redo = () => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0]!;
      return {
        past: [...h.past, h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
  };

  const playableCmsVideos = videos.filter(
    (v) => !v.isSample && (v.blobUrl || v.playbackUrl || v.storageKey),
  );

  const selectedClip =
    project.videoClips.find((c) => c.id === selectedClipId) || project.videoClips[0] || null;
  const selectedAudio =
    project.audioClips.find((a) => a.id === selectedAudioId) || project.audioClips[0] || null;
  const totalDuration = computeProjectDuration(project);

  // Add video clip from CMS or local file
  const addVideoClip = async (title: string, srcUrl: string, fallbackDur = 15) => {
    setStatusMsg(null);
    let durationSec = fallbackDur;
    let waveform: number[] = Array.from({ length: 48 }, () => 0.35);

    try {
      const vid = document.createElement("video");
      vid.preload = "metadata";
      vid.src = srcUrl;
      await new Promise<void>((res) => {
        vid.onloadedmetadata = () => res();
        vid.onerror = () => res();
      });
      if (Number.isFinite(vid.duration) && vid.duration > 0) {
        durationSec = Number(vid.duration.toFixed(2));
      }
      const audioAnalysis = await extractAudioAndWaveform(srcUrl, false).catch(() => null);
      if (audioAnalysis) {
        waveform = audioAnalysis.waveform;
        URL.revokeObjectURL(audioAnalysis.wavUrl);
      }
    } catch {
      // Use fallback duration & waveform
    }

    const id = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    pushState((prev) => {
      const startSec = prev.videoClips.reduce(
        (sum, c) => sum + Math.max(0.2, c.trimEndSec - c.trimStartSec),
        0,
      );
      const newClip: VideoTrackClip = {
        id,
        title,
        srcUrl,
        durationSec,
        startSec,
        trimStartSec: 0,
        trimEndSec: durationSec,
        crop: { x: 0, y: 0, w: 100, h: 100 },
        rotateDeg: 0,
        filter: "none",
        brightness: 100,
        blurPx: 0,
        vignette: false,
        transition: "none",
        volume: 1,
        muted: false,
        fadeInSec: 0,
        fadeOutSec: 0,
        noiseReduction: false,
        normalizeAudio: false,
        waveform,
      };
      return { ...prev, videoClips: [...prev.videoClips, newClip] };
    });
    setSelectedClipId(id);
  };

  const addAudioClip = async (
    title: string,
    kind: AudioTrackClip["kind"],
    srcUrl: string,
    fallbackDur = 10,
  ) => {
    let durationSec = fallbackDur;
    let waveform = Array.from({ length: 48 }, () => 0.4);
    try {
      const info = await extractAudioAndWaveform(srcUrl, false);
      durationSec = Number(info.durationSec.toFixed(2));
      waveform = info.waveform;
      URL.revokeObjectURL(info.wavUrl);
    } catch {
      // Use fallback
    }
    const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    pushState((prev) => ({
      ...prev,
      audioClips: [
        ...prev.audioClips,
        {
          id,
          title,
          kind,
          srcUrl,
          durationSec,
          startSec: Number(playheadSec.toFixed(2)),
          trimStartSec: 0,
          trimEndSec: durationSec,
          volume: kind === "music" ? 0.35 : 1,
          fadeInSec: 0.3,
          fadeOutSec: 0.4,
          noiseReduction: kind === "voiceover",
          normalizeAudio: kind === "voiceover",
          waveform,
        },
      ],
    }));
    setSelectedAudioId(id);
  };

  // Record mic voiceover directly onto Audio Track
  const toggleVoiceoverRecord = async () => {
    if (recordingVo && voRecorderRef.current) {
      voRecorderRef.current.stop();
      setRecordingVo(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      voChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) voChunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(voChunksRef.current, { type: rec.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        void addAudioClip(`Voiceover @ ${formatDuration(playheadSec)}`, "voiceover", url, 5);
      };
      voRecorderRef.current = rec;
      rec.start(200);
      setRecordingVo(true);
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Microphone permission denied for voiceover.",
      });
    }
  };

  // Extract real WAV audio from selected video clip
  const handleExtractAudio = async () => {
    if (!selectedClip) return;
    try {
      const res = await extractAudioAndWaveform(selectedClip.srcUrl, selectedClip.normalizeAudio);
      if (extractedWavUrl) URL.revokeObjectURL(extractedWavUrl);
      setExtractedWavUrl(res.wavUrl);
      await addAudioClip(
        `${selectedClip.title} (Extracted)`,
        "extracted",
        res.wavUrl,
        res.durationSec,
      );
      setStatusMsg({
        type: "success",
        text: `Extracted ${res.durationSec.toFixed(1)}s WAV audio track with real waveform.`,
      });
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to extract audio from this clip.",
      });
    }
  };

  // Render interactive preview frame at playheadSec
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const { width, height } = getCanvasDimensions(project.aspectRatio);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#071411";
    ctx.fillRect(0, 0, width, height);

    const activeClip = project.videoClips.find((c) => {
      const dur = Math.max(0.2, c.trimEndSec - c.trimStartSec);
      return playheadSec >= c.startSec && playheadSec <= c.startSec + dur;
    });

    if (activeClip) {
      if (
        !previewVideoRef.current ||
        previewVideoRef.current.dataset["src"] !== activeClip.srcUrl
      ) {
        const vid = document.createElement("video");
        vid.crossOrigin = "anonymous";
        vid.muted = true;
        vid.playsInline = true;
        vid.src = activeClip.srcUrl;
        vid.dataset["src"] = activeClip.srcUrl;
        previewVideoRef.current = vid;
      }
      const vid = previewVideoRef.current;
      const localOffset = playheadSec - activeClip.startSec;
      const targetTime = activeClip.trimStartSec + localOffset;
      const dur = Math.max(0.2, activeClip.trimEndSec - activeClip.trimStartSec);

      const paint = () => {
        ctx.fillStyle = "#071411";
        ctx.fillRect(0, 0, width, height);
        if (vid.videoWidth > 0 && vid.videoHeight > 0) {
          drawFrameWithTransforms(
            ctx,
            vid,
            vid.videoWidth,
            vid.videoHeight,
            width,
            height,
            activeClip,
            localOffset,
            dur,
          );
        }
        drawEditorOverlays(ctx, width, height, project, playheadSec, loadedImgMapRef.current);
      };

      if (Math.abs(vid.currentTime - targetTime) > 0.08 && vid.readyState >= 1) {
        vid.onseeked = paint;
        vid.currentTime = targetTime;
      } else if (vid.readyState >= 2) {
        paint();
      } else {
        vid.onloadeddata = paint;
      }
    } else {
      drawEditorOverlays(ctx, width, height, project, playheadSec, loadedImgMapRef.current);
    }
  }, [project, playheadSec]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setPlayheadSec((p) => {
        if (p + 0.1 >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return Number((p + 0.1).toFixed(2));
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [isPlaying, totalDuration]);

  const handleExport = async () => {
    setExporting(true);
    setExportProgress(0);
    setStatusMsg(null);
    try {
      const res = await exportEditorProject(project, setExportProgress);
      if (exportedVideo?.url) URL.revokeObjectURL(exportedVideo.url);
      const url = URL.createObjectURL(res.blob);
      setExportedVideo({ ...res, url });
      setStatusMsg({ type: "success", text: "Exported edited video successfully!" });
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to export project.",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleSaveToCms = async () => {
    if (!exportedVideo) return;
    setSavingToCms(true);
    try {
      const ext = exportedVideo.mimeType.includes("mp4") ? "mp4" : "webm";
      const saved = await uploadVideoFile(exportedVideo.blob, {
        title: project.title.trim() || "Edited Video",
        description: "Edited in TRUSTGRID Multitrack Editor",
        category: "Product Walkthroughs",
        durationSec: exportedVideo.durationSec,
        visibility: "public",
        status: "Published",
        filename: `${(project.title || "edited-video").toLowerCase().replace(/[^a-z0-9_-]/g, "_")}.${ext}`,
      });
      setStatusMsg({ type: "success", text: `Saved "${saved.title}" to CMS!` });
      setTimeout(() => nav({ to: "/videos/$videoId", params: { videoId: saved.id } }), 650);
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save edited video to CMS.",
      });
    } finally {
      setSavingToCms(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Undo/Redo/Aspect/Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
            Multitrack Video & Audio Editor
          </h1>
          <p className="text-xs text-muted-foreground">
            Trim, split, crop, rotate, apply filters/transitions, edit audio & waveforms, and export
            real video.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={history.past.length === 0}
            onClick={undo}
            className="btn btn-outline py-1.5 text-xs"
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>
          <button
            type="button"
            disabled={history.future.length === 0}
            onClick={redo}
            className="btn btn-outline py-1.5 text-xs"
          >
            <Redo2 className="h-3.5 w-3.5" /> Redo
          </button>
          <select
            aria-label="Aspect ratio"
            value={project.aspectRatio}
            onChange={(e) =>
              pushState((p) => ({ ...p, aspectRatio: e.target.value as AspectRatioPreset }))
            }
            className="input-field w-auto py-1.5 text-xs font-semibold"
          >
            <option value="16:9">16:9 Landscape</option>
            <option value="9:16">9:16 Vertical</option>
            <option value="1:1">1:1 Square</option>
            <option value="4:5">4:5 Portrait</option>
          </select>
          <button
            type="button"
            disabled={exporting || project.videoClips.length === 0}
            onClick={() => void handleExport()}
            className="btn btn-primary py-1.5 text-xs"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            {exporting ? `Exporting ${exportProgress}%` : "Export Video"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
            statusMsg.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Main Editor Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Media & Track Controls */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border bg-card p-4 shadow-card space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Film className="h-3.5 w-3.5 text-primary" /> Add Media & Tracks
            </h2>
            <input
              type="text"
              value={project.title}
              onChange={(e) => pushState((p) => ({ ...p, title: e.target.value }))}
              placeholder="Project Title"
              className="input-field text-xs font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="btn btn-outline py-1.5 text-xs cursor-pointer">
                <Plus className="h-3.5 w-3.5" /> Video File
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void addVideoClip(f.name, URL.createObjectURL(f));
                  }}
                />
              </label>
              <label className="btn btn-outline py-1.5 text-xs cursor-pointer">
                <Music className="h-3.5 w-3.5" /> Music / Audio
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void addAudioClip(f.name, "music", URL.createObjectURL(f));
                  }}
                />
              </label>
              <label className="btn btn-outline py-1.5 text-xs cursor-pointer">
                <ImageIcon className="h-3.5 w-3.5" /> Image Overlay
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = URL.createObjectURL(f);
                    const id = `img-${Date.now()}`;
                    const img = new Image();
                    img.src = url;
                    loadedImgMapRef.current.set(id, img);
                    pushState((p) => ({
                      ...p,
                      imageTracks: [
                        ...p.imageTracks,
                        {
                          id,
                          title: f.name,
                          srcUrl: url,
                          startSec: playheadSec,
                          endSec: playheadSec + 5,
                          xPct: 72,
                          yPct: 8,
                          widthPct: 22,
                          opacity: 0.95,
                        },
                      ],
                    }));
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => void toggleVoiceoverRecord()}
                className={`btn py-1.5 text-xs ${recordingVo ? "btn-danger" : "btn-outline"}`}
              >
                {recordingVo ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {recordingVo ? "Stop VO" : "Voiceover"}
              </button>
            </div>

            {playableCmsVideos.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  From My Videos ({playableCmsVideos.length})
                </p>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {playableCmsVideos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        void addVideoClip(
                          v.title,
                          v.blobUrl || v.playbackUrl || `/api/videos/${v.id}/playback`,
                          v.durationSec,
                        )
                      }
                      className="flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs hover:bg-muted"
                    >
                      <span className="truncate font-medium">{v.title}</span>
                      <span className="text-[10px] text-primary font-bold">+ Add</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Text & Subtitles */}
          <div className="rounded-2xl border bg-card p-4 shadow-card space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-primary" /> Animated Text & Subtitles
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Text overlay..."
                className="input-field py-1 text-xs"
              />
              <select
                value={newTextAnim}
                onChange={(e) => setNewTextAnim(e.target.value as TextAnimationType)}
                className="input-field w-28 py-1 text-xs"
              >
                <option value="none">Static</option>
                <option value="fade">Fade</option>
                <option value="slide-up">Slide Up</option>
                <option value="pop">Pop</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  pushState((p) => ({
                    ...p,
                    textTracks: [
                      ...p.textTracks,
                      {
                        id: `txt-${Date.now()}`,
                        text: newText.trim() || "Title",
                        startSec: playheadSec,
                        endSec: playheadSec + 4,
                        xPct: 12,
                        yPct: 18,
                        fontSize: 40,
                        color: "#ffffff",
                        bgColor: "rgba(16, 185, 129, 0.85)",
                        animation: newTextAnim,
                      },
                    ],
                  }))
                }
                className="btn btn-outline py-1 px-2.5 text-xs"
              >
                + Text
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Add subtitle caption at playhead..."
                className="input-field py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubtitle.trim()) return;
                  pushState((p) => ({
                    ...p,
                    subtitleTracks: [
                      ...p.subtitleTracks,
                      {
                        id: `sub-${Date.now()}`,
                        text: newSubtitle.trim(),
                        startSec: playheadSec,
                        endSec: playheadSec + 3.5,
                      },
                    ],
                  }));
                  setNewSubtitle("");
                }}
                className="btn btn-outline py-1 px-2.5 text-xs"
              >
                <Subtitles className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Selected Video Clip Inspector (Trim, Split, Crop, Rotate, Filter, Effects, Audio) */}
          {selectedClip && (
            <div className="rounded-2xl border bg-card p-4 shadow-card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Clip Inspector: {selectedClip.title}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    pushState((p) => ({
                      ...p,
                      videoClips: p.videoClips.filter((c) => c.id !== selectedClip.id),
                    }))
                  }
                  className="text-destructive hover:underline text-xs inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">Trim Start (s)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.2}
                    max={selectedClip.trimEndSec - 0.2}
                    value={selectedClip.trimStartSec}
                    onChange={(e) =>
                      pushState((p) => ({
                        ...p,
                        videoClips: trimVideoClip(
                          p.videoClips,
                          selectedClip.id,
                          Number(e.target.value),
                          selectedClip.trimEndSec,
                        ),
                      }))
                    }
                    className="input-field py-1 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">Trim End (s)</span>
                  <input
                    type="number"
                    min={selectedClip.trimStartSec + 0.2}
                    step={0.2}
                    max={selectedClip.durationSec}
                    value={selectedClip.trimEndSec}
                    onChange={(e) =>
                      pushState((p) => ({
                        ...p,
                        videoClips: trimVideoClip(
                          p.videoClips,
                          selectedClip.id,
                          selectedClip.trimStartSec,
                          Number(e.target.value),
                        ),
                      }))
                    }
                    className="input-field py-1 text-xs"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    pushState((p) => ({
                      ...p,
                      videoClips: splitVideoClipAtTime(p.videoClips, selectedClip.id, playheadSec),
                    }))
                  }
                  className="btn btn-outline py-1 text-xs"
                >
                  <Scissors className="h-3.5 w-3.5" /> Split
                </button>
                <button
                  type="button"
                  onClick={() =>
                    pushState((p) => ({
                      ...p,
                      videoClips: p.videoClips.map((c) =>
                        c.id === selectedClip.id
                          ? { ...c, rotateDeg: ((c.rotateDeg + 90) % 360) as 0 | 90 | 180 | 270 }
                          : c,
                      ),
                    }))
                  }
                  className="btn btn-outline py-1 text-xs"
                >
                  <RotateCw className="h-3.5 w-3.5" /> {selectedClip.rotateDeg}°
                </button>
                <button
                  type="button"
                  onClick={() => void handleExtractAudio()}
                  className="btn btn-outline py-1 text-xs"
                >
                  <Volume2 className="h-3.5 w-3.5" /> Extract WAV
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  aria-label="Filter"
                  value={selectedClip.filter}
                  onChange={(e) =>
                    pushState((p) => ({
                      ...p,
                      videoClips: p.videoClips.map((c) =>
                        c.id === selectedClip.id
                          ? { ...c, filter: e.target.value as VideoFilterPreset }
                          : c,
                      ),
                    }))
                  }
                  className="input-field py-1 text-xs"
                >
                  <option value="none">Filter: None</option>
                  <option value="vivid">Vivid</option>
                  <option value="grayscale">Grayscale</option>
                  <option value="sepia">Sepia</option>
                  <option value="warm">Warm</option>
                  <option value="cool">Cool</option>
                  <option value="contrast">High Contrast</option>
                </select>
                <select
                  aria-label="Transition"
                  value={selectedClip.transition}
                  onChange={(e) =>
                    pushState((p) => ({
                      ...p,
                      videoClips: p.videoClips.map((c) =>
                        c.id === selectedClip.id
                          ? { ...c, transition: e.target.value as TransitionType }
                          : c,
                      ),
                    }))
                  }
                  className="input-field py-1 text-xs"
                >
                  <option value="none">Transition: None</option>
                  <option value="fade">Fade</option>
                  <option value="crossfade">Crossfade</option>
                  <option value="slide">Slide</option>
                </select>
              </div>

              {/* Crop & Audio DSP */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <label className="space-y-1">
                  <span>Crop Width ({selectedClip.crop.w}%)</span>
                  <input
                    type="range"
                    min={30}
                    max={100}
                    value={selectedClip.crop.w}
                    onChange={(e) =>
                      pushState((p) => ({
                        ...p,
                        videoClips: p.videoClips.map((c) =>
                          c.id === selectedClip.id
                            ? { ...c, crop: { ...c.crop, w: Number(e.target.value) } }
                            : c,
                        ),
                      }))
                    }
                    className="w-full accent-emerald-600"
                  />
                </label>
                <label className="space-y-1">
                  <span>Volume ({Math.round(selectedClip.volume * 100)}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={selectedClip.volume}
                    onChange={(e) =>
                      pushState((p) => ({
                        ...p,
                        videoClips: p.videoClips.map((c) =>
                          c.id === selectedClip.id ? { ...c, volume: Number(e.target.value) } : c,
                        ),
                      }))
                    }
                    className="w-full accent-emerald-600"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-3 text-[11px]">
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={selectedClip.vignette}
                    onChange={(e) =>
                      pushState((p) => ({
                        ...p,
                        videoClips: p.videoClips.map((c) =>
                          c.id === selectedClip.id ? { ...c, vignette: e.target.checked } : c,
                        ),
                      }))
                    }
                  />
                  Vignette Effect
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={selectedClip.noiseReduction}
                    onChange={(e) =>
                      pushState((p) => ({
                        ...p,
                        videoClips: p.videoClips.map((c) =>
                          c.id === selectedClip.id ? { ...c, noiseReduction: e.target.checked } : c,
                        ),
                      }))
                    }
                  />
                  Noise Reduction
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={selectedClip.normalizeAudio}
                    onChange={(e) =>
                      pushState((p) => ({
                        ...p,
                        videoClips: p.videoClips.map((c) =>
                          c.id === selectedClip.id ? { ...c, normalizeAudio: e.target.checked } : c,
                        ),
                      }))
                    }
                  />
                  Normalize Audio
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Right: Preview Canvas + Multitrack Timeline + Export Result */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl border bg-slate-950 p-4 shadow-card space-y-3">
            <div className="flex items-center justify-center bg-black rounded-xl overflow-hidden max-h-[380px]">
              <canvas ref={previewCanvasRef} className="max-h-[380px] w-auto object-contain" />
            </div>
            <div className="flex items-center gap-3 text-white text-xs">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="btn btn-primary py-1.5 px-3 text-xs"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? "Pause" : "Play"}
              </button>
              <span className="font-mono">
                {formatDuration(Math.floor(playheadSec))} /{" "}
                {formatDuration(Math.ceil(totalDuration))}
              </span>
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.1}
                value={playheadSec}
                onChange={(e) => setPlayheadSec(Number(e.target.value))}
                className="flex-1 accent-emerald-500"
              />
            </div>
          </div>

          {/* Multitrack Timeline */}
          <div className="rounded-2xl border bg-card p-4 shadow-card space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Multitrack Timeline
            </h2>

            {/* Video Track */}
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground">Video Track</p>
              <div className="flex flex-wrap gap-2 rounded-xl border bg-muted/30 p-2 min-h-14">
                {project.videoClips.length === 0 ? (
                  <span className="text-xs text-muted-foreground m-auto">
                    Add a video from My Videos or local file to start editing.
                  </span>
                ) : (
                  project.videoClips.map((c, idx) => (
                    <div
                      key={c.id}
                      onClick={() => setSelectedClipId(c.id)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs transition min-w-[140px] ${
                        selectedClip?.id === c.id
                          ? "border-primary bg-primary/10"
                          : "bg-background hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold truncate max-w-[110px]">{c.title}</span>
                        <div className="flex gap-1 text-[10px]">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                pushState((p) => ({
                                  ...p,
                                  videoClips: reorderVideoClips(p.videoClips, idx, idx - 1),
                                }));
                              }}
                              className="px-1 rounded bg-muted hover:bg-primary/20"
                            >
                              ←
                            </button>
                          )}
                          {idx < project.videoClips.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                pushState((p) => ({
                                  ...p,
                                  videoClips: reorderVideoClips(p.videoClips, idx, idx + 1),
                                }));
                              }}
                              className="px-1 rounded bg-muted hover:bg-primary/20"
                            >
                              →
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Real Waveform Preview */}
                      <div className="mt-1 flex items-end gap-px h-4">
                        {c.waveform.slice(0, 28).map((bar, bIdx) => (
                          <span
                            key={bIdx}
                            className="w-1 rounded-full bg-emerald-500/70"
                            style={{ height: `${Math.max(18, Math.round(bar * 100))}%` }}
                          />
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Audio Track */}
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground">
                Audio / Voiceover / Music Track ({project.audioClips.length})
              </p>
              <div className="flex flex-wrap gap-2 rounded-xl border bg-muted/30 p-2 min-h-12">
                {project.audioClips.map((a) => (
                  <div
                    key={a.id}
                    onClick={() => setSelectedAudioId(a.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs ${
                      selectedAudio?.id === a.id ? "border-primary bg-primary/10" : "bg-background"
                    }`}
                  >
                    <p className="font-semibold truncate max-w-[150px]">{a.title}</p>
                    <div className="mt-1 flex items-end gap-px h-3">
                      {a.waveform.slice(0, 24).map((bar, bIdx) => (
                        <span
                          key={bIdx}
                          className="w-1 rounded-full bg-teal-500/70"
                          style={{ height: `${Math.max(15, Math.round(bar * 100))}%` }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Overlays Summary (Image, Text, Subtitles) */}
            <div className="grid grid-cols-3 gap-2 text-[11px] text-muted-foreground">
              <div className="rounded-lg border p-2">
                Images: <strong>{project.imageTracks.length}</strong>
              </div>
              <div className="rounded-lg border p-2">
                Text Overlays: <strong>{project.textTracks.length}</strong>
              </div>
              <div className="rounded-lg border p-2">
                Subtitles: <strong>{project.subtitleTracks.length}</strong>
              </div>
            </div>
          </div>

          {extractedWavUrl && (
            <div className="rounded-2xl border bg-card p-4 shadow-card flex items-center justify-between">
              <span className="text-xs font-semibold">Extracted Audio Track (WAV)</span>
              <a
                href={extractedWavUrl}
                download="extracted-audio.wav"
                className="btn btn-outline text-xs py-1"
              >
                <Download className="h-3.5 w-3.5" /> Download WAV
              </a>
            </div>
          )}

          {exportedVideo && (
            <div className="rounded-2xl border bg-card p-4 shadow-card space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Exported Video Preview</h3>
                <div className="flex gap-2">
                  <a
                    href={exportedVideo.url}
                    download={`${project.title || "edited-video"}.${exportedVideo.mimeType.includes("mp4") ? "mp4" : "webm"}`}
                    className="btn btn-outline text-xs py-1.5"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                  <button
                    type="button"
                    disabled={savingToCms}
                    onClick={() => void handleSaveToCms()}
                    className="btn btn-primary text-xs py-1.5"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    {savingToCms ? "Saving..." : "Save to CMS"}
                  </button>
                </div>
              </div>
              <video
                src={exportedVideo.url}
                controls
                className="w-full max-h-72 rounded-xl bg-black"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
