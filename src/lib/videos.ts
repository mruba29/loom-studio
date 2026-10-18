export type Video = {
  id: string;
  title: string;
  durationSec: number;
  createdAt: string; // ISO
  favorite: boolean;
  shared: boolean;
  /** true for clearly-labelled preview data with no real media file */
  isSample: boolean;
  /** object URL of a real local recording (session only) */
  blobUrl?: string;
  mimeType?: string;
  hue: number;
};

const day = 86_400_000;
const now = Date.now();

/** SAMPLE DATA — for UI preview only. These entries have no media files. */
export const SAMPLE_VIDEOS: Video[] = [
  { id: "sample-1", title: "Q3 product roadmap walkthrough", durationSec: 312, createdAt: new Date(now - day * 0.2).toISOString(), favorite: true, shared: true, isSample: true, hue: 268 },
  { id: "sample-2", title: "Bug repro: checkout button", durationSec: 74, createdAt: new Date(now - day * 1).toISOString(), favorite: false, shared: false, isSample: true, hue: 295 },
  { id: "sample-3", title: "Onboarding flow feedback", durationSec: 185, createdAt: new Date(now - day * 3).toISOString(), favorite: false, shared: true, isSample: true, hue: 230 },
  { id: "sample-4", title: "Design review — settings page", durationSec: 428, createdAt: new Date(now - day * 6).toISOString(), favorite: true, shared: false, isSample: true, hue: 200 },
  { id: "sample-5", title: "Weekly team update", durationSec: 241, createdAt: new Date(now - day * 12).toISOString(), favorite: false, shared: false, isSample: true, hue: 320 },
];

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export type SortKey = "newest" | "oldest" | "title" | "duration";

export function filterAndSort(videos: Video[], query: string, sort: SortKey) {
  const q = query.trim().toLowerCase();
  const list = q ? videos.filter((v) => v.title.toLowerCase().includes(q)) : [...videos];
  list.sort((a, b) => {
    if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
    if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
    if (sort === "title") return a.title.localeCompare(b.title);
    return b.durationSec - a.durationSec;
  });
  return list;
}
