import type { Video } from "./videos";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function splitHeadline(title: string): [string, string] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 3) {
    return [words.join(" "), ""];
  }
  const mid = Math.ceil(words.length / 2);
  const line1 = words.slice(0, mid).join(" ");
  let line2 = words.slice(mid).join(" ");
  if (line2.length > 24) {
    line2 = `${line2.slice(0, 21)}...`;
  }
  return [line1.length > 24 ? `${line1.slice(0, 21)}...` : line1, line2];
}

/**
 * Generates a crisp 16:9 YouTube-style SVG thumbnail data URI for videos
 * that do not have a custom image thumbnail or playable video frame.
 */
export function buildYouTubeThumbnailDataUrl(
  video: Pick<Video, "title" | "category" | "hue" | "author">,
): string {
  const hue = Number.isFinite(video.hue) ? video.hue : 160;
  const hue2 = (hue + 38) % 360;
  const category = escapeXml((video.category || "Loom Studio").toUpperCase().slice(0, 22));
  const authorName = escapeXml((video.author?.name || "Ruba").slice(0, 22));
  const [line1, line2] = splitHeadline(video.title || "Untitled Video");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="hsl(${hue}, 42%, 14%)" />
      <stop offset="55%" stop-color="hsl(${hue}, 55%, 22%)" />
      <stop offset="100%" stop-color="hsl(${hue2}, 62%, 28%)" />
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="hsl(${hue}, 82%, 58%)" />
      <stop offset="100%" stop-color="hsl(${hue2}, 84%, 64%)" />
    </linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#bg)" />
  <circle cx="540" cy="60" r="140" fill="hsl(${hue2}, 80%, 55%)" opacity="0.14" />
  <circle cx="90" cy="330" r="110" fill="hsl(${hue}, 80%, 55%)" opacity="0.12" />

  <!-- Subtle Grid -->
  <g stroke="#ffffff" stroke-opacity="0.06" stroke-width="1">
    <line x1="0" y1="90" x2="640" y2="90" />
    <line x1="0" y1="180" x2="640" y2="180" />
    <line x1="0" y1="270" x2="640" y2="270" />
    <line x1="160" y1="0" x2="160" y2="360" />
    <line x1="320" y1="0" x2="320" y2="360" />
    <line x1="480" y1="0" x2="480" y2="360" />
  </g>

  <!-- Right-side Miniature Screen Preview Card -->
  <g transform="translate(362, 54)">
    <rect x="0" y="0" width="242" height="218" rx="14" fill="#0f172a" fill-opacity="0.82" stroke="#ffffff" stroke-opacity="0.18" />
    <circle cx="18" cy="18" r="4" fill="#ef4444" />
    <circle cx="32" cy="18" r="4" fill="#f59e0b" />
    <circle cx="46" cy="18" r="4" fill="#10b981" />
    <rect x="68" y="13" width="110" height="10" rx="5" fill="#ffffff" fill-opacity="0.14" />
    <rect x="16" y="40" width="210" height="72" rx="8" fill="url(#accent)" fill-opacity="0.22" stroke="url(#accent)" stroke-opacity="0.45" />
    <polyline points="28,96 66,72 104,84 146,56 186,66 212,48" fill="none" stroke="url(#accent)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="16" y="126" width="98" height="34" rx="7" fill="#ffffff" fill-opacity="0.08" />
    <rect x="124" y="126" width="102" height="34" rx="7" fill="#ffffff" fill-opacity="0.08" />
    <rect x="16" y="170" width="210" height="10" rx="5" fill="#ffffff" fill-opacity="0.16" />
    <rect x="16" y="188" width="152" height="10" rx="5" fill="#ffffff" fill-opacity="0.1" />
  </g>

  <!-- Category Pill -->
  <rect x="34" y="54" width="${Math.max(110, category.length * 8.2 + 24)}" height="28" rx="14" fill="url(#accent)" />
  <text x="48" y="72" fill="#04120e" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11" font-weight="800" letter-spacing="0.8">${category}</text>

  <!-- YouTube-Style Bold Headline -->
  <text x="34" y="142" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="27" font-weight="800">${escapeXml(line1)}</text>
  ${line2 ? `<text x="34" y="178" fill="#e2e8f0" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="24" font-weight="700">${escapeXml(line2)}</text>` : ""}

  <!-- Presenter Tag -->
  <rect x="34" y="256" width="196" height="38" rx="19" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.2" />
  <circle cx="54" cy="275" r="12" fill="url(#accent)" />
  <text x="54" y="279" text-anchor="middle" fill="#04120e" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11" font-weight="800">${escapeXml((video.author?.name || "R").slice(0, 1).toUpperCase())}</text>
  <text x="74" y="279" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="600">${authorName}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
