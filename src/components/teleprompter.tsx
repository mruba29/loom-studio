import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, ScrollText, X, Minus, Plus } from "lucide-react";

type FloatingTeleprompterProps = {
  open: boolean;
  onClose: () => void;
};

export function FloatingTeleprompter({ open, onClose }: FloatingTeleprompterProps) {
  const [script, setScript] = useState(
    "Welcome to TRUSTGRID!\n\nToday I'll walk you through our latest product updates, key metrics, and next steps for the team.\n\nFirst, let's look at the workflow improvements...",
  );
  const [scrolling, setScrolling] = useState(false);
  const [speedPxPerSec, setSpeedPxPerSec] = useState(36);
  const [fontSize, setFontSize] = useState(20);
  const [editing, setEditing] = useState(false);

  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  useEffect(() => {
    if (!open || !scrolling) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTsRef.current = 0;
      return;
    }

    const step = (ts: number) => {
      if (!lastTsRef.current) lastTsRef.current = ts;
      const dtSec = Math.min(0.1, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;

      const el = scrollBoxRef.current;
      if (el) {
        el.scrollTop += speedPxPerSec * dtSec;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setScrolling(false);
          return;
        }
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [open, scrolling, speedPxPerSec]);

  if (!open) return null;

  const handleReset = () => {
    setScrolling(false);
    if (scrollBoxRef.current) scrollBoxRef.current.scrollTop = 0;
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border bg-slate-950/95 text-white shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
          <ScrollText className="h-4 w-4" />
          <span>Floating Teleprompter</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="rounded px-2 py-0.5 text-[11px] font-semibold bg-white/10 hover:bg-white/20"
          >
            {editing ? "Read" : "Edit Script"}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close teleprompter"
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {editing ? (
        <div className="p-3">
          <textarea
            value={script}
            onChange={(e) => setScript(e.target.value)}
            rows={7}
            placeholder="Paste or type your presentation script..."
            className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white outline-none focus:border-emerald-400"
          />
        </div>
      ) : (
        <div
          ref={scrollBoxRef}
          className="h-48 overflow-y-auto px-4 py-3 leading-relaxed whitespace-pre-wrap"
          style={{ fontSize: `${fontSize}px` }}
        >
          {script}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3 py-2 text-[11px]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setScrolling((s) => !s);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-emerald-400"
          >
            {scrolling ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {scrolling ? "Pause" : "Start"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset scroll"
            className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1">
            <span className="text-white/60">Speed</span>
            <input
              type="range"
              min={10}
              max={120}
              step={4}
              value={speedPxPerSec}
              onChange={(e) => setSpeedPxPerSec(Number(e.target.value))}
              className="w-16 accent-emerald-400"
            />
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.max(14, f - 2))}
              className="rounded bg-white/10 p-1 hover:bg-white/20"
              aria-label="Decrease font size"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-6 text-center">{fontSize}</span>
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.min(36, f + 2))}
              className="rounded bg-white/10 p-1 hover:bg-white/20"
              aria-label="Increase font size"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
