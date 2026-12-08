import {
  computeAudioWaveform,
  encodePcmToWavBlob,
  normalizePcmChannels,
} from "./video-editor-engine";
import { getSupportedMergeMimeType } from "./video-merger";

export type ProductBgPreset = "office" | "studio" | "home" | "corporate" | "outdoor" | "custom";

export const PRODUCT_BG_GRADIENTS: Record<ProductBgPreset, [string, string]> = {
  office: ["#0f172a", "#1e3a5f"],
  studio: ["#06221c", "#0f4c3a"],
  home: ["#27211b", "#4a3b2c"],
  corporate: ["#090d16", "#1e293b"],
  outdoor: ["#0b2b26", "#14532d"],
  custom: ["#071e1c", "#134e4a"],
};

export type ProductVideoSceneInput = {
  productName: string;
  productDescription: string;
  productSpecs: string;
  scriptText: string;
  productImages: Array<{ name: string; url: string }>;
  brandLogoUrl?: string | undefined;
  backgroundPreset: ProductBgPreset;
  customBgUrl?: string | undefined;
  avatarName: string;
  attireLabel: string;
  audioUrl?: string | undefined;
  durationSec: number;
};

/**
 * Renders a real multi-scene Product-to-Video MP4/WebM file from actual uploaded
 * product images, logo, background, script captions, and optional synchronized voiceover audio.
 */
export async function renderProductPromoVideo(
  input: ProductVideoSceneInput,
  onProgress?: (percent: number) => void,
): Promise<{ blob: Blob; mimeType: string; durationSec: number }> {
  if (input.productImages.length === 0) {
    throw new Error("Upload at least one product image to generate a Product-to-Video clip.");
  }

  const width = 1280;
  const height = 720;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const loadImg = (url: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });

  const loadedProductImgs = (
    await Promise.all(input.productImages.map((p) => loadImg(p.url)))
  ).filter((i): i is HTMLImageElement => i !== null);

  if (loadedProductImgs.length === 0) {
    throw new Error("Could not decode uploaded product images.");
  }

  const logoImg = input.brandLogoUrl ? await loadImg(input.brandLogoUrl) : null;
  const customBgImg =
    input.backgroundPreset === "custom" && input.customBgUrl
      ? await loadImg(input.customBgUrl)
      : null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const audioDest = audioCtx.createMediaStreamDestination();

  let voiceAudioEl: HTMLAudioElement | null = null;
  if (input.audioUrl) {
    voiceAudioEl = document.createElement("audio");
    voiceAudioEl.crossOrigin = "anonymous";
    voiceAudioEl.src = input.audioUrl;
    const src = audioCtx.createMediaElementSource(voiceAudioEl);
    src.connect(audioDest);
  }

  const stream = new MediaStream([
    ...canvas.captureStream(30).getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const mimeType = getSupportedMergeMimeType();
  const recorder = new MediaRecorder(
    stream,
    mimeType ? { mimeType, videoBitsPerSecond: 3_500_000 } : undefined,
  );
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const totalSec = Math.max(4, Math.min(60, input.durationSec || 12));
  const donePromise = new Promise<{ blob: Blob; mimeType: string; durationSec: number }>(
    (resolve, reject) => {
      recorder.onstop = () => {
        const finalMime = mimeType || "video/webm";
        resolve({
          blob: new Blob(chunks, { type: finalMime }),
          mimeType: finalMime,
          durationSec: Math.round(totalSec),
        });
      };
      recorder.onerror = () => reject(new Error("Product video MediaRecorder failed."));
    },
  );

  recorder.start(250);
  if (voiceAudioEl) {
    await voiceAudioEl.play().catch(() => undefined);
  }

  const sentences = input.scriptText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const lines = sentences.length > 0 ? sentences : [input.productDescription || input.productName];

  const [bg1, bg2] = PRODUCT_BG_GRADIENTS[input.backgroundPreset];
  const startMs = performance.now();

  try {
    await new Promise<void>((resolve) => {
      const renderFrame = (now: number) => {
        const elapsedSec = (now - startMs) / 1000;
        if (elapsedSec >= totalSec) {
          resolve();
          return;
        }

        const progress = Math.min(1, elapsedSec / totalSec);
        onProgress?.(Math.min(98, Math.round(progress * 100)));

        // Background
        if (customBgImg) {
          ctx.drawImage(customBgImg, 0, 0, width, height);
          ctx.fillStyle = "rgba(4, 15, 12, 0.45)";
          ctx.fillRect(0, 0, width, height);
        } else {
          const grad = ctx.createLinearGradient(0, 0, width, height);
          grad.addColorStop(0, bg1);
          grad.addColorStop(1, bg2);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }

        // Active product image with smooth Ken Burns zoom
        const sceneIdx = Math.min(
          loadedProductImgs.length - 1,
          Math.floor(progress * loadedProductImgs.length),
        );
        const img = loadedProductImgs[sceneIdx]!;
        const sceneProgress = (progress * loadedProductImgs.length) % 1;
        const zoom = 1 + sceneProgress * 0.08;

        const cardX = 640;
        const cardY = 110;
        const cardW = 570;
        const cardH = 420;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 24);
        ctx.clip();
        const scale = Math.max(cardW / img.width, cardH / img.height) * zoom;
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, cardX + (cardW - dw) / 2, cardY + (cardH - dh) / 2, dw, dh);
        ctx.restore();

        // Left-side Product Title, Specs & Avatar/Attire badge
        ctx.fillStyle = "#10b981";
        ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(
          input.avatarName.toUpperCase() + " · " + input.attireLabel.toUpperCase(),
          64,
          130,
        );

        ctx.fillStyle = "#ffffff";
        ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(input.productName || "Featured Product", 64, 190, 540);

        ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
        ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText((input.productSpecs || input.productDescription).slice(0, 75), 64, 245, 540);

        // Brand logo top-left
        if (logoImg) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(64, 42, 48, 48, 12);
          ctx.clip();
          ctx.drawImage(logoImg, 64, 42, 48, 48);
          ctx.restore();
        }

        // Dynamic script caption lower-third
        const lineIdx = Math.min(lines.length - 1, Math.floor(progress * lines.length));
        const caption = lines[lineIdx] || "";
        if (caption) {
          ctx.fillStyle = "rgba(5, 12, 18, 0.85)";
          ctx.beginPath();
          ctx.roundRect(64, 580, width - 128, 86, 16);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText(caption.slice(0, 95), 92, 630, width - 184);
        }

        requestAnimationFrame(renderFrame);
      };
      requestAnimationFrame(renderFrame);
    });
  } finally {
    if (voiceAudioEl) voiceAudioEl.pause();
    if (recorder.state !== "inactive") recorder.stop();
    await audioCtx.close().catch(() => undefined);
  }

  onProgress?.(100);
  return donePromise;
}

/**
 * Real WebAudio Speech Augmentation DSP:
 * Applies highpass rumble removal, 3kHz voice clarity presence boost,
 * and PCM peak normalization while preserving the original recording for A/B comparison.
 */
export async function augmentSpeechRecording(
  mediaUrl: string,
  options: { noiseReduction: boolean; voiceClarity: boolean; normalize: boolean },
): Promise<{
  augmentedWavBlob: Blob;
  augmentedUrl: string;
  durationSec: number;
  originalWaveform: number[];
  augmentedWaveform: number[];
}> {
  const res = await fetch(mediaUrl);
  if (!res.ok) throw new Error("Unable to load audio for speech augmentation.");
  const arrBuf = await res.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const tempCtx = new AudioCtx();

  try {
    const decoded = await tempCtx.decodeAudioData(arrBuf);
    const origChannels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      origChannels.push(decoded.getChannelData(c));
    }
    const { waveform: originalWaveform } = computeAudioWaveform(origChannels, 48);

    const offline = new OfflineAudioContext(
      decoded.numberOfChannels,
      decoded.length,
      decoded.sampleRate,
    );
    const src = offline.createBufferSource();
    src.buffer = decoded;
    let tail: AudioNode = src;

    if (options.noiseReduction) {
      const hp = offline.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 85;
      const lp = offline.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 7600;
      tail.connect(hp);
      hp.connect(lp);
      tail = lp;
    }

    if (options.voiceClarity) {
      const clarity = offline.createBiquadFilter();
      clarity.type = "peaking";
      clarity.frequency.value = 3000;
      clarity.Q.value = 1.2;
      clarity.gain.value = 4.5;
      tail.connect(clarity);
      tail = clarity;
    }

    tail.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();

    let outChannels: Float32Array[] = [];
    for (let c = 0; c < rendered.numberOfChannels; c++) {
      outChannels.push(rendered.getChannelData(c));
    }
    if (options.normalize) {
      outChannels = normalizePcmChannels(outChannels, 0.92);
    }

    const { waveform: augmentedWaveform } = computeAudioWaveform(outChannels, 48);
    const augmentedWavBlob = encodePcmToWavBlob(outChannels, rendered.sampleRate);
    const augmentedUrl = URL.createObjectURL(augmentedWavBlob);

    return {
      augmentedWavBlob,
      augmentedUrl,
      durationSec: rendered.duration,
      originalWaveform,
      augmentedWaveform,
    };
  } finally {
    await tempCtx.close().catch(() => undefined);
  }
}

export type BodyLanguageGuidance = {
  framingScore: number;
  cameraPositionTip: string;
  postureTip: string;
  gestureTip: string;
  recommendedLayout: string;
};

export function evaluateBodyLanguageGuidance(
  aspectRatio: "16:9" | "9:16" | "1:1" | "4:5",
  presenterPosition: "left" | "center" | "right",
): BodyLanguageGuidance {
  return {
    framingScore: presenterPosition === "center" ? 94 : 91,
    cameraPositionTip: "Position camera at eye level, leaving 10–15% headroom above your head.",
    postureTip:
      "Sit or stand upright with shoulders relaxed and keep your torso centered in the frame.",
    gestureTip:
      "Keep hand gestures inside the chest-to-shoulder zone so they stay visible without clipping.",
    recommendedLayout:
      aspectRatio === "9:16"
        ? "Vertical Spotlight (9:16): Presenter centered top-half, product/captions lower-half."
        : presenterPosition === "right"
          ? "Split Presentation (16:9): Product showcase left (60%), presenter right (40%)."
          : "Rule-of-Thirds Studio (16:9): Presenter balanced with lower-third branding.",
  };
}
