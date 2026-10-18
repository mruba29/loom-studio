import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Real browser recording via getDisplayMedia / getUserMedia + MediaRecorder.
 * Nothing here is simulated: if the browser denies or lacks an API, an error is surfaced.
 */
export type SourceMode = "screen-camera" | "screen" | "camera";
export type RecorderStatus = "idle" | "recording" | "paused" | "stopped";

export function useRecorder() {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; mimeType: string; durationSec: number } | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const streams = useRef<MediaStream[]>([]);
  const timer = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  const stopTracks = () => {
    streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streams.current = [];
  };
  const clearTimer = () => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
  };
  const startTimer = () => {
    clearTimer();
    timer.current = window.setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
    }, 1000);
  };

  /** Live webcam preview before / during recording */
  const enableCameraPreview = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera API not supported in this browser.");
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraStream((old) => {
        old?.getTracks().forEach((t) => t.stop());
        return s;
      });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not access camera.");
    }
  }, []);

  const disableCameraPreview = useCallback(() => {
    setCameraStream((old) => {
      old?.getTracks().forEach((t) => t.stop());
      return null;
    });
  }, []);

  const start = useCallback(
    async (mode: SourceMode, mic: boolean) => {
      setError(null);
      setResult(null);
      try {
        if (typeof MediaRecorder === "undefined") throw new Error("MediaRecorder is not supported in this browser.");
        const tracks: MediaStreamTrack[] = [];
        if (mode !== "camera") {
          if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("Screen capture is not supported in this browser.");
          const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
          streams.current.push(screen);
          tracks.push(...screen.getVideoTracks());
          screen.getVideoTracks()[0]?.addEventListener("ended", () => recorderRef.current?.state !== "inactive" && recorderRef.current?.stop());
        } else {
          const cam = await navigator.mediaDevices.getUserMedia({ video: true });
          streams.current.push(cam);
          tracks.push(...cam.getVideoTracks());
        }
        if (mic) {
          const audio = await navigator.mediaDevices.getUserMedia({ audio: true });
          streams.current.push(audio);
          tracks.push(...audio.getAudioTracks());
        }
        // Note: in screen+camera mode the webcam is shown as a live bubble; the
        // recorded file contains the screen (+mic). Compositing to canvas is a future step.
        const stream = new MediaStream(tracks);
        const mimeType = ["video/webm;codecs=vp9,opus", "video/webm", "video/mp4"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
        const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        chunks.current = [];
        rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
        rec.onstop = () => {
          clearTimer();
          const type = rec.mimeType || "video/webm";
          const blob = new Blob(chunks.current, { type });
          setResult({ url: URL.createObjectURL(blob), mimeType: type, durationSec: elapsedRef.current });
          setStatus("stopped");
          stopTracks();
        };
        recorderRef.current = rec;
        elapsedRef.current = 0;
        setElapsed(0);
        rec.start(1000);
        startTimer();
        setStatus("recording");
      } catch (e) {
        stopTracks();
        setStatus("idle");
        setError(e instanceof Error ? e.message : "Recording could not start.");
      }
    },
    [],
  );

  const pause = () => {
    recorderRef.current?.pause();
    clearTimer();
    setStatus("paused");
  };
  const resume = () => {
    recorderRef.current?.resume();
    startTimer();
    setStatus("recording");
  };
  const stop = () => recorderRef.current?.state !== "inactive" && recorderRef.current?.stop();
  const reset = () => {
    setResult(null);
    setElapsed(0);
    setStatus("idle");
  };

  useEffect(
    () => () => {
      clearTimer();
      stopTracks();
    },
    [],
  );

  return { status, elapsed, error, result, cameraStream, start, pause, resume, stop, reset, enableCameraPreview, disableCameraPreview };
}
