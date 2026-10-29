import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Full browser recording engine via getDisplayMedia / getUserMedia + MediaRecorder + Canvas Compositor.
 * Supports screen-only, camera-only, and screen+camera with picture-in-picture canvas composition.
 */
export type SourceMode = "screen-camera" | "screen" | "camera";
export type RecorderStatus = "idle" | "recording" | "paused" | "stopped";

export type RecordingResult = {
  url: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
};

export type DevicePermissions = {
  camera: "prompt" | "granted" | "denied" | "unsupported";
  microphone: "prompt" | "granted" | "denied" | "unsupported";
  screenSupported: boolean;
};

export function useRecorder() {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [permissions, setPermissions] = useState<DevicePermissions>({
    camera: "prompt",
    microphone: "prompt",
    screenSupported: typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia,
  });

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const activeStreams = useRef<MediaStream[]>([]);
  const timer = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);
  const hiddenElementsRef = useRef<{
    canvas?: HTMLCanvasElement | undefined;
    screenVideo?: HTMLVideoElement | undefined;
    camVideo?: HTMLVideoElement | undefined;
  }>({});

  const checkPermissions = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) return;

    const screenSupported = !!navigator.mediaDevices.getDisplayMedia;
    let cameraStatus: DevicePermissions["camera"] = "prompt";
    let micStatus: DevicePermissions["microphone"] = "prompt";

    try {
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const camPerm = await navigator.permissions.query({ name: "camera" as PermissionName });
          cameraStatus = camPerm.state;
          camPerm.onchange = () => {
            setPermissions((p) => ({ ...p, camera: camPerm.state }));
          };
        } catch {
          // Camera permission query not supported in all browsers
        }

        try {
          const micPerm = await navigator.permissions.query({ name: "microphone" as PermissionName });
          micStatus = micPerm.state;
          micPerm.onchange = () => {
            setPermissions((p) => ({ ...p, microphone: micPerm.state }));
          };
        } catch {
          // Mic query not supported
        }
      }
    } catch {
      // Ignore query errors
    }

    setPermissions({
      camera: cameraStatus,
      microphone: micStatus,
      screenSupported,
    });
  }, []);

  useEffect(() => {
    checkPermissions();
  }, [checkPermissions]);

  const stopTracks = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    activeStreams.current.forEach((s) => {
      s.getTracks().forEach((t) => {
        t.stop();
      });
    });
    activeStreams.current = [];

    // Cleanup offscreen video elements
    if (hiddenElementsRef.current.screenVideo) {
      hiddenElementsRef.current.screenVideo.srcObject = null;
      hiddenElementsRef.current.screenVideo.remove();
      hiddenElementsRef.current.screenVideo = undefined;
    }
    if (hiddenElementsRef.current.camVideo) {
      hiddenElementsRef.current.camVideo.srcObject = null;
      hiddenElementsRef.current.camVideo.remove();
      hiddenElementsRef.current.camVideo = undefined;
    }
  }, []);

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
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera API is not supported in this browser.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      setCameraStream((old) => {
        old?.getTracks().forEach((t) => t.stop());
        return stream;
      });
      setPermissions((p) => ({ ...p, camera: "granted" }));
      setError(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not access camera.";
      setPermissions((p) => ({ ...p, camera: "denied" }));
      setError(msg);
    }
  }, []);

  const disableCameraPreview = useCallback(() => {
    setCameraStream((old) => {
      old?.getTracks().forEach((t) => t.stop());
      return null;
    });
  }, []);

  /**
   * Start recording with selected mode (screen, camera, or screen-camera)
   */
  const start = useCallback(
    async (mode: SourceMode, mic: boolean) => {
      setError(null);
      setResult(null);

      try {
        if (typeof MediaRecorder === "undefined") {
          throw new Error("MediaRecorder API is not supported in this browser.");
        }

        stopTracks();
        let recordStream: MediaStream;

        // 1. Camera Only Mode
        if (mode === "camera") {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
            audio: mic,
          });
          activeStreams.current.push(camStream);
          recordStream = camStream;
          setPermissions((p) => ({ ...p, camera: "granted", microphone: mic ? "granted" : p.microphone }));
        }
        // 2. Screen + Camera Composited Mode
        else if (mode === "screen-camera") {
          if (!navigator.mediaDevices?.getDisplayMedia) {
            throw new Error("Screen capture is not supported in your browser or device.");
          }

          const screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: { ideal: 30 } },
            audio: true, // system audio if supported
          });
          activeStreams.current.push(screenStream);

          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 } },
            audio: mic,
          });
          activeStreams.current.push(camStream);
          setCameraStream(camStream);

          // Handle user stopping screen share via browser floating bar
          screenStream.getVideoTracks()[0]?.addEventListener("ended", () => {
            if (recorderRef.current && recorderRef.current.state !== "inactive") {
              recorderRef.current.stop();
            }
          });

          // Canvas Compositor for PIP
          const canvas = document.createElement("canvas");
          canvas.width = 1920;
          canvas.height = 1080;
          const ctx = canvas.getContext("2d")!;

          const screenVid = document.createElement("video");
          screenVid.autoplay = true;
          screenVid.muted = true;
          screenVid.srcObject = screenStream;
          await screenVid.play();

          const camVid = document.createElement("video");
          camVid.autoplay = true;
          camVid.muted = true;
          camVid.srcObject = camStream;
          await camVid.play();

          hiddenElementsRef.current = { canvas, screenVideo: screenVid, camVideo: camVid };

          const drawFrame = () => {
            if (!screenVid.paused && !screenVid.ended) {
              // Draw full screen
              ctx.drawImage(screenVid, 0, 0, canvas.width, canvas.height);

              // Draw circular camera PIP bubble (bottom-left)
              if (!camVid.paused && !camVid.ended) {
                const bubbleRadius = 140;
                const bubbleX = 60 + bubbleRadius;
                const bubbleY = canvas.height - 60 - bubbleRadius;

                ctx.save();
                ctx.beginPath();
                ctx.arc(bubbleX, bubbleY, bubbleRadius, 0, Math.PI * 2);
                ctx.closePath();
                ctx.clip();

                // Center crop webcam into circular aspect
                const minDim = Math.min(camVid.videoWidth, camVid.videoHeight);
                const sx = (camVid.videoWidth - minDim) / 2;
                const sy = (camVid.videoHeight - minDim) / 2;
                ctx.drawImage(
                  camVid,
                  sx,
                  sy,
                  minDim,
                  minDim,
                  bubbleX - bubbleRadius,
                  bubbleY - bubbleRadius,
                  bubbleRadius * 2,
                  bubbleRadius * 2
                );
                ctx.restore();

                // Modern glow border around bubble
                ctx.beginPath();
                ctx.arc(bubbleX, bubbleY, bubbleRadius, 0, Math.PI * 2);
                ctx.lineWidth = 6;
                ctx.strokeStyle = "#8b5cf6";
                ctx.stroke();
              }
            }
            animFrameRef.current = requestAnimationFrame(drawFrame);
          };

          animFrameRef.current = requestAnimationFrame(drawFrame);

          // Capture canvas stream at 30 FPS
          const canvasStream = canvas.captureStream(30);
          const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

          // Include mic audio tracks
          if (mic) {
            combinedTracks.push(...camStream.getAudioTracks());
          }
          // Include system audio if user shared it
          screenStream.getAudioTracks().forEach((t) => combinedTracks.push(t));

          recordStream = new MediaStream(combinedTracks);
        }
        // 3. Screen Only Mode
        else {
          if (!navigator.mediaDevices?.getDisplayMedia) {
            throw new Error("Screen capture is not supported in your browser or device.");
          }

          const screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: { ideal: 30 } },
            audio: true,
          });
          activeStreams.current.push(screenStream);

          screenStream.getVideoTracks()[0]?.addEventListener("ended", () => {
            if (recorderRef.current && recorderRef.current.state !== "inactive") {
              recorderRef.current.stop();
            }
          });

          const tracks: MediaStreamTrack[] = [...screenStream.getVideoTracks()];
          if (mic) {
            const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            activeStreams.current.push(micStream);
            tracks.push(...micStream.getAudioTracks());
            setPermissions((p) => ({ ...p, microphone: "granted" }));
          }
          screenStream.getAudioTracks().forEach((t) => tracks.push(t));
          recordStream = new MediaStream(tracks);
        }

        // Determine best supported MIME type
        const supportedMimes = [
          "video/webm;codecs=vp9,opus",
          "video/webm;codecs=vp8,opus",
          "video/webm",
          "video/mp4",
        ];
        const selectedMime = supportedMimes.find((m) => MediaRecorder.isTypeSupported(m)) || "";

        const rec = new MediaRecorder(
          recordStream,
          selectedMime ? { mimeType: selectedMime } : undefined
        );

        chunks.current = [];
        rec.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunks.current.push(e.data);
          }
        };

        rec.onstop = () => {
          clearTimer();
          stopTracks();

          const finalMime = rec.mimeType || "video/webm";
          const blob = new Blob(chunks.current, { type: finalMime });
          const url = URL.createObjectURL(blob);

          setResult({
            url,
            blob,
            mimeType: finalMime,
            durationSec: elapsedRef.current,
            sizeBytes: blob.size,
          });
          setStatus("stopped");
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
        const msg = e instanceof Error ? e.message : "Recording could not start.";
        setError(msg);
      }
    },
    [stopTracks]
  );

  const pause = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.pause();
      clearTimer();
      setStatus("paused");
    }
  }, []);

  const resume = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === "paused") {
      recorderRef.current.resume();
      startTimer();
      setStatus("recording");
    }
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }, []);

  const reset = useCallback(() => {
    if (result?.url) {
      URL.revokeObjectURL(result.url);
    }
    setResult(null);
    setElapsed(0);
    setStatus("idle");
    setError(null);
  }, [result]);

  useEffect(() => {
    return () => {
      clearTimer();
      stopTracks();
    };
  }, [stopTracks]);

  return {
    status,
    elapsed,
    error,
    result,
    cameraStream,
    permissions,
    start,
    pause,
    resume,
    stop,
    reset,
    enableCameraPreview,
    disableCameraPreview,
  };
}
