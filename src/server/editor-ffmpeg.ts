import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";
import { getVideoById, createVideo } from "./db";
import { getVideoStoragePath, saveVideoFile, videoFileExists } from "./storage";
import type { VideoAuthor, VideoRecord } from "./types";

const execFileAsync = promisify(execFile);

export async function isFfmpegAvailable(): Promise<{ available: boolean; bin: string }> {
  const bin = process.env["FFMPEG_PATH"]?.trim() || "ffmpeg";
  try {
    await execFileAsync(bin, ["-version"], { timeout: 5000 });
    return { available: true, bin };
  } catch {
    return { available: false, bin };
  }
}

export type FfmpegProcessOperation =
  | {
      op: "trim";
      videoId: string;
      startSec: number;
      endSec: number;
      title?: string;
    }
  | {
      op: "extract_audio";
      videoId: string;
      normalize?: boolean;
    };

export async function runServerFfmpegOperation(
  payload: FfmpegProcessOperation,
  user: VideoAuthor,
): Promise<
  | { processed: true; outputKind: "video" | "audio"; video?: VideoRecord; storageKey: string }
  | { processed: false; ffmpegAvailable: boolean; reason: string }
> {
  const ff = await isFfmpegAvailable();
  if (!ff.available) {
    return {
      processed: false,
      ffmpegAvailable: false,
      reason: "Server FFmpeg binary is not installed; use the browser WebAudio + Canvas exporter.",
    };
  }

  const source = getVideoById(payload.videoId);
  if (!source || source.isSample || !videoFileExists(source.storageKey)) {
    return {
      processed: false,
      ffmpegAvailable: true,
      reason: "Source media binary not found in storage.",
    };
  }

  const inputPath = getVideoStoragePath(source.storageKey);
  const outId = `edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (payload.op === "extract_audio") {
    const outKey = `${outId}.mp3`;
    const tmpOut = path.join(path.dirname(inputPath), outKey);
    const args = [
      "-y",
      "-i",
      inputPath,
      "-vn",
      ...(payload.normalize ? ["-af", "loudnorm"] : []),
      "-b:a",
      "192k",
      tmpOut,
    ];
    await execFileAsync(ff.bin, args, { timeout: 120_000 });
    return { processed: true, outputKind: "audio", storageKey: outKey };
  }

  // Trim operation
  const outKey = `${outId}.webm`;
  const tmpOut = path.join(path.dirname(inputPath), outKey);
  const dur = Math.max(0.5, payload.endSec - payload.startSec);
  await execFileAsync(
    ff.bin,
    [
      "-y",
      "-ss",
      String(payload.startSec),
      "-i",
      inputPath,
      "-t",
      String(dur),
      "-c",
      "copy",
      tmpOut,
    ],
    { timeout: 120_000 },
  );

  const buf = await fs.promises.readFile(tmpOut);
  await saveVideoFile(outKey, buf, source.mimeType);

  const newRecord: VideoRecord = {
    ...source,
    id: outId,
    title: payload.title?.trim() || `${source.title} (Trimmed)`,
    ownerId: user.id,
    organizationId: user.organizationId,
    author: user,
    storageKey: outKey,
    fileSize: buf.length,
    durationSec: Math.round(dur),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  createVideo(newRecord);
  return { processed: true, outputKind: "video", video: newRecord, storageKey: outKey };
}
