import { getSupportedMergeMimeType } from "./video-merger";

export type AspectRatioPreset = "16:9" | "9:16" | "1:1" | "4:5";
export type VideoFilterPreset =
  "none" | "grayscale" | "sepia" | "vivid" | "warm" | "cool" | "contrast";
export type TransitionType = "none" | "fade" | "crossfade" | "slide";
export type TextAnimationType = "none" | "fade" | "slide-up" | "pop";

export type VideoTrackClip = {
  id: string;
  title: string;
  srcUrl: string;
  durationSec: number;
  startSec: number;
  trimStartSec: number;
  trimEndSec: number;
  crop: { x: number; y: number; w: number; h: number }; // percentage 0..100
  rotateDeg: 0 | 90 | 180 | 270;
  filter: VideoFilterPreset;
  brightness: number; // 50..150 (%)
  blurPx: number; // 0..16
  vignette: boolean;
  transition: TransitionType;
  volume: number; // 0..1.5
  muted: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  noiseReduction: boolean;
  normalizeAudio: boolean;
  waveform: number[];
};

export type AudioTrackClip = {
  id: string;
  title: string;
  kind: "voiceover" | "music" | "extracted";
  srcUrl: string;
  durationSec: number;
  startSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
  noiseReduction: boolean;
  normalizeAudio: boolean;
  waveform: number[];
};

export type ImageTrackItem = {
  id: string;
  title: string;
  srcUrl: string;
  startSec: number;
  endSec: number;
  xPct: number;
  yPct: number;
  widthPct: number;
  opacity: number;
};

export type TextTrackItem = {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
  xPct: number;
  yPct: number;
  fontSize: number;
  color: string;
  bgColor: string;
  animation: TextAnimationType;
};

export type SubtitleTrackItem = {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
};

export type EditorProjectState = {
  title: string;
  aspectRatio: AspectRatioPreset;
  videoClips: VideoTrackClip[];
  audioClips: AudioTrackClip[];
  imageTracks: ImageTrackItem[];
  textTracks: TextTrackItem[];
  subtitleTracks: SubtitleTrackItem[];
};

export function getCanvasDimensions(aspect: AspectRatioPreset): { width: number; height: number } {
  switch (aspect) {
    case "9:16":
      return { width: 720, height: 1280 };
    case "1:1":
      return { width: 1080, height: 1080 };
    case "4:5":
      return { width: 864, height: 1080 };
    case "16:9":
    default:
      return { width: 1280, height: 720 };
  }
}

export function buildCanvasFilterString(
  filter: VideoFilterPreset,
  brightness = 100,
  blurPx = 0,
): string {
  const parts: string[] = [];
  if (brightness !== 100) parts.push(`brightness(${brightness}%)`);
  if (blurPx > 0) parts.push(`blur(${blurPx}px)`);
  switch (filter) {
    case "grayscale":
      parts.push("grayscale(100%)");
      break;
    case "sepia":
      parts.push("sepia(85%)");
      break;
    case "vivid":
      parts.push("saturate(155%) contrast(110%)");
      break;
    case "warm":
      parts.push("sepia(25%) saturate(125%)");
      break;
    case "cool":
      parts.push("hue-rotate(15deg) saturate(115%)");
      break;
    case "contrast":
      parts.push("contrast(135%)");
      break;
    case "none":
    default:
      break;
  }
  return parts.length > 0 ? parts.join(" ") : "none";
}

export function reflowContiguousClips(clips: VideoTrackClip[]): VideoTrackClip[] {
  let cursor = 0;
  return clips.map((c) => {
    const len = Math.max(0.2, c.trimEndSec - c.trimStartSec);
    const updated = { ...c, startSec: Number(cursor.toFixed(3)) };
    cursor += len;
    return updated;
  });
}

export function splitVideoClipAtTime(
  clips: VideoTrackClip[],
  clipId: string,
  timelineSec: number,
): VideoTrackClip[] {
  const idx = clips.findIndex((c) => c.id === clipId);
  if (idx === -1) return clips;
  const target = clips[idx];
  if (!target) return clips;

  const clipDur = Math.max(0.2, target.trimEndSec - target.trimStartSec);
  const localOffset = timelineSec - target.startSec;
  if (localOffset <= 0.2 || localOffset >= clipDur - 0.2) {
    return clips;
  }

  const splitPoint = Number((target.trimStartSec + localOffset).toFixed(3));
  const left: VideoTrackClip = {
    ...target,
    id: `${target.id}-a`,
    trimEndSec: splitPoint,
  };
  const right: VideoTrackClip = {
    ...target,
    id: `${target.id}-b-${Date.now().toString(36)}`,
    title: `${target.title} (Part 2)`,
    trimStartSec: splitPoint,
  };

  const next = [...clips.slice(0, idx), left, right, ...clips.slice(idx + 1)];
  return reflowContiguousClips(next);
}

export function trimVideoClip(
  clips: VideoTrackClip[],
  clipId: string,
  trimStartSec: number,
  trimEndSec: number,
): VideoTrackClip[] {
  const next = clips.map((c) => {
    if (c.id !== clipId) return c;
    const clampedStart = Math.max(0, Math.min(trimStartSec, c.durationSec - 0.2));
    const clampedEnd = Math.max(clampedStart + 0.2, Math.min(trimEndSec, c.durationSec));
    return {
      ...c,
      trimStartSec: Number(clampedStart.toFixed(2)),
      trimEndSec: Number(clampedEnd.toFixed(2)),
    };
  });
  return reflowContiguousClips(next);
}

export function reorderVideoClips(
  clips: VideoTrackClip[],
  fromIndex: number,
  toIndex: number,
): VideoTrackClip[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= clips.length ||
    toIndex >= clips.length ||
    fromIndex === toIndex
  ) {
    return clips;
  }
  const copy = [...clips];
  const [moved] = copy.splice(fromIndex, 1);
  if (!moved) return clips;
  copy.splice(toIndex, 0, moved);
  return reflowContiguousClips(copy);
}

export function computeProjectDuration(project: EditorProjectState): number {
  const videoEnd = project.videoClips.reduce(
    (max, c) => Math.max(max, c.startSec + Math.max(0.2, c.trimEndSec - c.trimStartSec)),
    0,
  );
  const audioEnd = project.audioClips.reduce(
    (max, a) => Math.max(max, a.startSec + Math.max(0.2, a.trimEndSec - a.trimStartSec)),
    0,
  );
  const textEnd = project.textTracks.reduce((max, t) => Math.max(max, t.endSec), 0);
  const subEnd = project.subtitleTracks.reduce((max, s) => Math.max(max, s.endSec), 0);
  return Math.max(1, Number(Math.max(videoEnd, audioEnd, textEnd, subEnd).toFixed(2)));
}

/**
 * Computes normalized RMS waveform bars (0.05..1.0) from decoded PCM AudioBuffer.
 */
export function computeAudioWaveform(
  channels: Float32Array[],
  bars = 64,
): { waveform: number[]; peakAmplitude: number } {
  const ch0 = channels[0];
  if (!ch0 || ch0.length === 0) {
    return { waveform: Array.from({ length: bars }, () => 0.1), peakAmplitude: 0 };
  }

  const blockSize = Math.max(1, Math.floor(ch0.length / bars));
  const rawRms: number[] = [];
  let peakAmplitude = 0;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    let sumSq = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      const sample = Math.abs(ch0[j] || 0);
      if (sample > peakAmplitude) peakAmplitude = sample;
      sumSq += sample * sample;
      count++;
    }
    rawRms.push(count > 0 ? Math.sqrt(sumSq / count) : 0);
  }

  const maxRms = Math.max(...rawRms, 0.001);
  const waveform = rawRms.map((v) => Number(Math.max(0.06, Math.min(1, v / maxRms)).toFixed(3)));
  return { waveform, peakAmplitude };
}

/**
 * Normalizes PCM channel samples to target peak amplitude (0..1).
 */
export function normalizePcmChannels(channels: Float32Array[], targetPeak = 0.92): Float32Array[] {
  let maxAbs = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const a = Math.abs(ch[i] || 0);
      if (a > maxAbs) maxAbs = a;
    }
  }
  if (maxAbs <= 0.0001) return channels;
  const gain = targetPeak / maxAbs;
  return channels.map((ch) => {
    const out = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      out[i] = Math.max(-1, Math.min(1, (ch[i] || 0) * gain));
    }
    return out;
  });
}

/**
 * Encodes PCM Float32 channels into a playable 16-bit PCM WAV Blob.
 */
export function encodePcmToWavBlob(channels: Float32Array[], sampleRate = 44100): Blob {
  const numChannels = Math.max(1, channels.length);
  const numFrames = channels[0]?.length || 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c]?.[i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export async function extractAudioAndWaveform(
  srcUrl: string,
  normalize = false,
): Promise<{
  wavBlob: Blob;
  wavUrl: string;
  durationSec: number;
  waveform: number[];
}> {
  const res = await fetch(srcUrl);
  if (!res.ok) throw new Error("Failed to read media source for audio extraction.");
  const arrBuf = await res.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrBuf);
    const rawChannels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      rawChannels.push(decoded.getChannelData(c));
    }
    const processed = normalize ? normalizePcmChannels(rawChannels) : rawChannels;
    const { waveform } = computeAudioWaveform(processed, 64);
    const wavBlob = encodePcmToWavBlob(processed, decoded.sampleRate);
    const wavUrl = URL.createObjectURL(wavBlob);
    return {
      wavBlob,
      wavUrl,
      durationSec: decoded.duration,
      waveform,
    };
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export function drawFrameWithTransforms(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  clip: Pick<
    VideoTrackClip,
    "crop" | "rotateDeg" | "filter" | "brightness" | "blurPx" | "vignette" | "transition"
  >,
  localProgressSec: number,
  clipDurationSec: number,
): void {
  const cropX = Math.max(0, Math.min(95, clip.crop.x)) / 100;
  const cropY = Math.max(0, Math.min(95, clip.crop.y)) / 100;
  const cropW = Math.max(5, Math.min(100 - clip.crop.x, clip.crop.w)) / 100;
  const cropH = Math.max(5, Math.min(100 - clip.crop.y, clip.crop.h)) / 100;

  const sx = Math.round(srcW * cropX);
  const sy = Math.round(srcH * cropY);
  const sw = Math.max(1, Math.round(srcW * cropW));
  const sh = Math.max(1, Math.round(srcH * cropH));

  ctx.save();
  if ("filter" in ctx) {
    ctx.filter = buildCanvasFilterString(clip.filter, clip.brightness, clip.blurPx);
  }

  // Transition envelope
  let alpha = 1;
  let slideOffsetX = 0;
  const transSec = Math.min(0.6, clipDurationSec / 3);
  if (clip.transition === "fade" || clip.transition === "crossfade") {
    if (localProgressSec < transSec) {
      alpha = Math.max(0.05, localProgressSec / transSec);
    } else if (clipDurationSec - localProgressSec < transSec) {
      alpha = Math.max(0.05, (clipDurationSec - localProgressSec) / transSec);
    }
  } else if (clip.transition === "slide" && localProgressSec < transSec) {
    slideOffsetX = Math.round((1 - localProgressSec / transSec) * canvasW * 0.25);
  }
  ctx.globalAlpha = alpha;

  const rad = (clip.rotateDeg * Math.PI) / 180;
  ctx.translate(canvasW / 2 + slideOffsetX, canvasH / 2);
  if (rad !== 0) ctx.rotate(rad);

  const rotated = clip.rotateDeg === 90 || clip.rotateDeg === 270;
  const targetW = rotated ? canvasH : canvasW;
  const targetH = rotated ? canvasW : canvasH;
  const scale = Math.min(targetW / sw, targetH / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);

  ctx.drawImage(source, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  if (clip.vignette) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      canvasW / 2,
      canvasH / 2,
      Math.min(canvasW, canvasH) * 0.28,
      canvasW / 2,
      canvasH / 2,
      Math.max(canvasW, canvasH) * 0.72,
    );
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.58)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.restore();
  }
}

export function drawEditorOverlays(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  project: EditorProjectState,
  timelineSec: number,
  loadedImages: Map<string, HTMLImageElement>,
): void {
  // Image tracks
  for (const imgItem of project.imageTracks) {
    if (timelineSec < imgItem.startSec || timelineSec > imgItem.endSec) continue;
    const img = loadedImages.get(imgItem.id);
    if (!img || !img.complete || img.naturalWidth === 0) continue;
    const dw = Math.round((imgItem.widthPct / 100) * canvasW);
    const dh = Math.round((img.naturalHeight / img.naturalWidth) * dw);
    const dx = Math.round((imgItem.xPct / 100) * canvasW);
    const dy = Math.round((imgItem.yPct / 100) * canvasH);
    ctx.save();
    ctx.globalAlpha = Math.max(0.05, Math.min(1, imgItem.opacity));
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  // Animated Text tracks
  for (const txt of project.textTracks) {
    if (timelineSec < txt.startSec || timelineSec > txt.endSec) continue;
    const localT = timelineSec - txt.startSec;
    ctx.save();
    let alpha = 1;
    let yOffset = 0;
    let scale = 1;
    if (txt.animation === "fade") {
      alpha = Math.min(1, localT / 0.4);
    } else if (txt.animation === "slide-up") {
      const p = Math.min(1, localT / 0.4);
      alpha = p;
      yOffset = Math.round((1 - p) * 28);
    } else if (txt.animation === "pop") {
      const p = Math.min(1, localT / 0.25);
      scale = 0.75 + p * 0.25;
    }
    ctx.globalAlpha = alpha;
    const fontPx = Math.round((txt.fontSize * canvasW) / 1280);
    ctx.font = `800 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const metrics = ctx.measureText(txt.text);
    const padX = Math.round(16 * (canvasW / 1280));
    const padY = Math.round(10 * (canvasW / 1280));
    const x = Math.round((txt.xPct / 100) * canvasW);
    const y = Math.round((txt.yPct / 100) * canvasH) + yOffset;

    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (txt.bgColor && txt.bgColor !== "transparent") {
      ctx.fillStyle = txt.bgColor;
      ctx.beginPath();
      ctx.roundRect(-padX, -fontPx / 2 - padY, metrics.width + padX * 2, fontPx + padY * 2, 10);
      ctx.fill();
    }
    ctx.fillStyle = txt.color;
    ctx.textBaseline = "middle";
    ctx.fillText(txt.text, 0, 0);
    ctx.restore();
  }

  // Subtitle track
  const activeSub = project.subtitleTracks.find(
    (s) => timelineSec >= s.startSec && timelineSec <= s.endSec,
  );
  if (activeSub && activeSub.text.trim()) {
    ctx.save();
    const fontPx = Math.max(16, Math.round((24 * canvasW) / 1280));
    ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const textW = ctx.measureText(activeSub.text).width;
    const padX = 20;
    const boxW = Math.min(canvasW - 48, textW + padX * 2);
    const boxH = fontPx + 20;
    const bx = (canvasW - boxW) / 2;
    const by = canvasH - boxH - Math.round(28 * (canvasH / 720));

    ctx.fillStyle = "rgba(8, 12, 20, 0.84)";
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(activeSub.text, canvasW / 2, by + boxH / 2, boxW - 16);
    ctx.restore();
  }
}

/**
 * Renders the multitrack timeline project into a real playable video file
 * with Canvas rendering + synchronized WebAudio DSP (noise reduction, normalization, fade in/out).
 */
export async function exportEditorProject(
  project: EditorProjectState,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<{ blob: Blob; mimeType: string; durationSec: number }> {
  if (project.videoClips.length === 0) {
    throw new Error("Add at least one video clip to export.");
  }

  const { width, height } = getCanvasDimensions(project.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  // Preload image track overlays
  const loadedImages = new Map<string, HTMLImageElement>();
  await Promise.all(
    project.imageTracks.map(
      (item) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            loadedImages.set(item.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = item.srcUrl;
        }),
    ),
  );

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const audioDest = audioCtx.createMediaStreamDestination();

  // Schedule separate audio tracks (voiceover / background music)
  const audioElements: HTMLAudioElement[] = [];
  for (const aClip of project.audioClips) {
    const audioEl = document.createElement("audio");
    audioEl.crossOrigin = "anonymous";
    audioEl.src = aClip.srcUrl;
    audioEl.currentTime = aClip.trimStartSec;
    const srcNode = audioCtx.createMediaElementSource(audioEl);
    let tail: AudioNode = srcNode;

    if (aClip.noiseReduction) {
      const hp = audioCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 85;
      const lp = audioCtx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 7500;
      tail.connect(hp);
      hp.connect(lp);
      tail = lp;
    }

    const gain = audioCtx.createGain();
    const baseVol = Math.max(0, Math.min(1.5, aClip.volume * (aClip.normalizeAudio ? 1.15 : 1)));
    const clipLen = Math.max(0.2, aClip.trimEndSec - aClip.trimStartSec);
    const t0 = audioCtx.currentTime + aClip.startSec;
    gain.gain.setValueAtTime(aClip.fadeInSec > 0 ? 0.001 : baseVol, t0);
    if (aClip.fadeInSec > 0) {
      gain.gain.linearRampToValueAtTime(baseVol, t0 + Math.min(clipLen / 2, aClip.fadeInSec));
    }
    if (aClip.fadeOutSec > 0) {
      const fadeOutStart = t0 + Math.max(0, clipLen - aClip.fadeOutSec);
      gain.gain.setValueAtTime(baseVol, fadeOutStart);
      gain.gain.linearRampToValueAtTime(0.001, t0 + clipLen);
    }
    tail.connect(gain);
    gain.connect(audioDest);
    audioElements.push(audioEl);
  }

  const canvasStream = canvas.captureStream(30);
  const combined = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const mimeType = getSupportedMergeMimeType();
  const recorder = new MediaRecorder(
    combined,
    mimeType ? { mimeType, videoBitsPerSecond: 3_500_000 } : undefined,
  );
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const totalDur = computeProjectDuration(project);
  const exportDone = new Promise<{ blob: Blob; mimeType: string; durationSec: number }>(
    (resolve, reject) => {
      recorder.onstop = () => {
        const finalType = mimeType || "video/webm";
        resolve({
          blob: new Blob(chunks, { type: finalType }),
          mimeType: finalType,
          durationSec: Math.round(totalDur),
        });
      };
      recorder.onerror = () => reject(new Error("Export MediaRecorder failed."));
    },
  );

  recorder.start(250);

  let elapsedTimeline = 0;
  try {
    for (let i = 0; i < project.videoClips.length; i++) {
      if (signal?.aborted) throw new Error("Export cancelled.");
      const clip = project.videoClips[i]!;
      const clipDur = Math.max(0.2, clip.trimEndSec - clip.trimStartSec);

      const videoEl = document.createElement("video");
      videoEl.crossOrigin = "anonymous";
      videoEl.playsInline = true;
      videoEl.src = clip.srcUrl;
      await new Promise<void>((res, rej) => {
        videoEl.onloadedmetadata = () => res();
        videoEl.onerror = () => rej(new Error(`Failed to load clip "${clip.title}".`));
      });

      videoEl.currentTime = clip.trimStartSec;
      await new Promise<void>((res) => {
        videoEl.onseeked = () => res();
      });

      const vSrcNode = audioCtx.createMediaElementSource(videoEl);
      let vTail: AudioNode = vSrcNode;
      if (clip.noiseReduction) {
        const hp = audioCtx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 85;
        vTail.connect(hp);
        vTail = hp;
      }
      const vGain = audioCtx.createGain();
      const targetVol = clip.muted ? 0 : Math.max(0, Math.min(1.5, clip.volume));
      vGain.gain.setValueAtTime(clip.fadeInSec > 0 ? 0.001 : targetVol, audioCtx.currentTime);
      if (clip.fadeInSec > 0 && !clip.muted) {
        vGain.gain.linearRampToValueAtTime(
          targetVol,
          audioCtx.currentTime + Math.min(clipDur / 2, clip.fadeInSec),
        );
      }
      vTail.connect(vGain);
      vGain.connect(audioDest);

      // Start synced audio tracks that begin in this clip window
      for (let aIdx = 0; aIdx < project.audioClips.length; aIdx++) {
        const ac = project.audioClips[aIdx]!;
        const aEl = audioElements[aIdx];
        if (aEl && ac.startSec >= elapsedTimeline && ac.startSec < elapsedTimeline + clipDur) {
          void aEl.play().catch(() => undefined);
        }
      }

      await videoEl.play();
      await new Promise<void>((res) => {
        const tick = () => {
          if (signal?.aborted) {
            videoEl.pause();
            res();
            return;
          }
          const localElapsed = Math.max(0, videoEl.currentTime - clip.trimStartSec);
          const timelineNow = elapsedTimeline + localElapsed;

          ctx.fillStyle = "#06110e";
          ctx.fillRect(0, 0, width, height);
          if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            drawFrameWithTransforms(
              ctx,
              videoEl,
              videoEl.videoWidth,
              videoEl.videoHeight,
              width,
              height,
              clip,
              localElapsed,
              clipDur,
            );
          }
          drawEditorOverlays(ctx, width, height, project, timelineNow, loadedImages);
          onProgress?.(Math.min(98, Math.round((timelineNow / totalDur) * 100)));

          if (videoEl.currentTime >= clip.trimEndSec - 0.04 || videoEl.ended) {
            videoEl.pause();
            res();
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      elapsedTimeline += clipDur;
    }
  } finally {
    for (const aEl of audioElements) aEl.pause();
    if (recorder.state !== "inactive") recorder.stop();
    await audioCtx.close().catch(() => undefined);
  }

  onProgress?.(100);
  return exportDone;
}
