/**
 * Browser-based sequential video merging engine using HTMLVideoElement, Canvas compositor,
 * Web Audio API mixing (AudioContext -> MediaStreamAudioDestinationNode), and MediaRecorder.
 * Normalizes resolution (720p/1080p), framerate (30fps), codec, and audio synchronization
 * into one real playable video Blob without modifying original source videos.
 */

export type MergeClip = {
  uid: string;
  title: string;
  src: string;
  durationSec: number;
  sourceType: "cms" | "local";
  mimeType?: string | undefined;
};

export type MergeProgress = {
  percent: number;
  currentClipIndex: number;
  totalClips: number;
  currentClipTitle: string;
};

export type MergedVideoResult = {
  blob: Blob;
  url: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
};

export type MergeOptions = {
  clips: MergeClip[];
  resolution?: "720p" | "1080p" | undefined;
  onProgress?: ((progress: MergeProgress) => void) | undefined;
  signal?: AbortSignal | undefined;
};

const RESOLUTION_MAP = {
  "720p": { width: 1280, height: 720, fps: 30 },
  "1080p": { width: 1920, height: 1080, fps: 30 },
} as const;

export function getSupportedMergeMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=h264,opus",
    "video/webm",
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

/**
 * Reorders an array of clips cleanly when dragging from `fromIndex` to `toIndex`.
 */
export function reorderClips<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  if (moved === undefined) return list;
  copy.splice(toIndex, 0, moved);
  return copy;
}

/**
 * Merges an ordered list of video clips into one real playable video Blob.
 */
export async function mergeVideoClips(options: MergeOptions): Promise<MergedVideoResult> {
  const { clips, resolution = "1080p", onProgress, signal } = options;

  if (clips.length < 2) {
    throw new Error("Please select at least 2 videos to merge.");
  }
  if (typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder API is not supported in this browser.");
  }
  if (
    typeof HTMLCanvasElement === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  ) {
    throw new Error("Canvas captureStream() is not supported in this browser.");
  }

  const dims = RESOLUTION_MAP[resolution];
  const canvas = document.createElement("canvas");
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Failed to initialize 2D canvas context for video merging.");
  }

  // Create reusable video element and Web Audio destination for synchronized audio
  const videoEl = document.createElement("video");
  videoEl.playsInline = true;
  videoEl.crossOrigin = "anonymous";
  videoEl.preload = "auto";

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const audioCtx = AudioCtx ? new AudioCtx() : null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;

  if (audioCtx) {
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => {});
    }
    audioDest = audioCtx.createMediaStreamDestination();
    try {
      const sourceNode = audioCtx.createMediaElementSource(videoEl);
      sourceNode.connect(audioDest);
    } catch {
      // If media element audio routing fails, continue video-only
    }
  }

  const canvasStream = canvas.captureStream(dims.fps);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  if (audioDest) {
    combinedTracks.push(...audioDest.stream.getAudioTracks());
  }

  const combinedStream = new MediaStream(combinedTracks);
  const selectedMime = getSupportedMergeMimeType();
  const recorder = new MediaRecorder(
    combinedStream,
    selectedMime ? { mimeType: selectedMime } : undefined,
  );

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  let tickerId: number | null = null;
  let aborted = false;

  const cleanup = () => {
    if (tickerId !== null) {
      window.clearInterval(tickerId);
      tickerId = null;
    }
    videoEl.pause();
    videoEl.src = "";
    videoEl.remove();
    combinedStream.getTracks().forEach((t) => t.stop());
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
  };

  if (signal) {
    signal.addEventListener(
      "abort",
      () => {
        aborted = true;
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
        cleanup();
      },
      { once: true },
    );
  }

  const drawCurrentVideoFrame = () => {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      const sw = videoEl.videoWidth;
      const sh = videoEl.videoHeight;
      const scale = Math.min(canvas.width / sw, canvas.height / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (canvas.width - dw) / 2;
      const dy = (canvas.height - dh) / 2;
      ctx.drawImage(videoEl, dx, dy, dw, dh);
    }
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => {
      reject(new Error("MediaRecorder encountered an error while encoding the merged video."));
    };
    recorder.onstop = () => {
      if (aborted) {
        reject(new Error("Video merge was cancelled."));
        return;
      }
      const finalMime = recorder.mimeType || selectedMime || "video/webm";
      resolve(new Blob(chunks, { type: finalMime }));
    };
  });

  // Start rendering loop & recording
  tickerId = window.setInterval(drawCurrentVideoFrame, Math.round(1000 / dims.fps));
  recorder.start(500);

  let completedSec = 0;
  const totalEstimatedSec = Math.max(
    1,
    clips.reduce((acc, c) => acc + Math.max(1, c.durationSec || 5), 0),
  );

  try {
    for (let i = 0; i < clips.length; i++) {
      if (aborted) throw new Error("Video merge was cancelled.");
      const clip = clips[i];
      if (!clip) continue;

      await new Promise<void>((resolve, reject) => {
        const onEnded = () => {
          detach();
          const clipDur =
            Number.isFinite(videoEl.duration) && videoEl.duration > 0
              ? videoEl.duration
              : clip.durationSec || 5;
          completedSec += clipDur;
          resolve();
        };

        const onError = () => {
          detach();
          reject(
            new Error(
              `Failed to load or decode clip "${clip.title}". Ensure it is a valid playable video.`,
            ),
          );
        };

        const onTimeUpdate = () => {
          const currentSec = completedSec + (videoEl.currentTime || 0);
          const pct = Math.min(99, Math.round((currentSec / totalEstimatedSec) * 100));
          onProgress?.({
            percent: pct,
            currentClipIndex: i,
            totalClips: clips.length,
            currentClipTitle: clip.title,
          });
        };

        const detach = () => {
          videoEl.removeEventListener("ended", onEnded);
          videoEl.removeEventListener("error", onError);
          videoEl.removeEventListener("timeupdate", onTimeUpdate);
        };

        videoEl.addEventListener("ended", onEnded);
        videoEl.addEventListener("error", onError);
        videoEl.addEventListener("timeupdate", onTimeUpdate);

        videoEl.src = clip.src;
        videoEl.load();
        videoEl.play().catch((playErr) => {
          detach();
          reject(
            new Error(
              playErr instanceof Error
                ? `Playback error on "${clip.title}": ${playErr.message}`
                : `Could not play clip "${clip.title}".`,
            ),
          );
        });
      });
    }

    onProgress?.({
      percent: 100,
      currentClipIndex: clips.length - 1,
      totalClips: clips.length,
      currentClipTitle: clips[clips.length - 1]?.title || "",
    });

    if (recorder.state !== "inactive") {
      recorder.stop();
    }

    const mergedBlob = await stopPromise;
    cleanup();

    const url = URL.createObjectURL(mergedBlob);
    return {
      blob: mergedBlob,
      url,
      mimeType: mergedBlob.type || "video/webm",
      durationSec: Math.max(1, Math.round(completedSec)),
      sizeBytes: mergedBlob.size,
    };
  } catch (err) {
    if (recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    cleanup();
    throw err;
  }
}
