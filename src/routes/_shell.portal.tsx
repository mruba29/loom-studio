import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search, Compass, Play, Sparkles, Filter, Eye, Clock, Share2 } from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { filterAndSort, type SortKey, formatDuration, formatDate } from "@/lib/videos";

export const Route = createFileRoute("/_shell/portal")({
  head: () => ({
    meta: [
      { title: "Video Portal — Loom Studio" },
      {
        name: "description",
        content: "Explore public and team video messages, tutorials, and walkthroughs.",
      },
    ],
  }),
  component: VideoPortalPage,
});

const CATEGORIES = [
  "All",
  "Product Walkthroughs",
  "Engineering & Code",
  "Design Reviews",
  "Bug Reports",
  "Company Updates",
];

function VideoPortalPage() {
  const { videos } = useVideos();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<SortKey>("views");

  // Filter by search query, then category
  const filtered = filterAndSort(videos, query, sort).filter((v) => {
    if (category === "All") return true;
    return v.category === category || (v.tags && v.tags.includes(category));
  });

  const featured = videos.find((v) => v.id === "sample-1") || videos[0];

  return (
    <div className="space-y-8">
      {/* Portal Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-2">
            <Compass className="h-3.5 w-3.5" />
            <span>Community & Workspace Portal</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-foreground">
            Explore Video Messages
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse asynchronous updates, demos, bug reproductions, and engineering syncs.
          </p>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative min-w-[240px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search portal videos…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="input-field sm:w-44"
          >
            <option value="views">Most Popular</option>
            <option value="newest">Newest First</option>
            <option value="duration">Longest Duration</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>

      {/* Featured Video Hero (when not actively searching) */}
      {!query && category === "All" && featured && (
        <div className="relative overflow-hidden rounded-3xl border bg-card shadow-card group transition hover:shadow-glow">
          <div className="grid lg:grid-cols-12 gap-6 p-6 sm:p-8">
            <div className="lg:col-span-7 relative aspect-video overflow-hidden rounded-2xl bg-foreground">
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={{
                  background: `linear-gradient(135deg, oklch(0.55 0.22 ${featured.hue}), oklch(0.40 0.24 ${featured.hue + 40}))`,
                }}
              >
                {featured.blobUrl ? (
                  <video src={featured.blobUrl} className="h-full w-full object-cover" muted />
                ) : (
                  <div className="text-center text-white/90 space-y-2 p-4">
                    <span className="grid h-16 w-16 place-items-center rounded-full bg-white/20 backdrop-blur-md mx-auto group-hover:scale-110 transition">
                      <Play className="h-8 w-8 fill-current translate-x-0.5" />
                    </span>
                    <span className="text-xs uppercase font-bold tracking-wider rounded-full bg-white/20 px-3 py-1">
                      Featured Walkthrough
                    </span>
                  </div>
                )}
                <span className="absolute bottom-3 right-3 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                  {formatDuration(featured.durationSec)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                    Featured
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {featured.category || "General"}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-foreground leading-snug">
                  {featured.title}
                </h2>
                <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
                  {featured.description ||
                    "In-depth walkthrough covering architecture, releases, and key updates."}
                </p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                  <span className="flex items-center gap-1 font-semibold text-foreground">
                    <Eye className="h-3.5 w-3.5 text-primary" />
                    {(featured.views || 0).toLocaleString()} views
                  </span>
                  <span>•</span>
                  <span>{formatDate(featured.createdAt)}</span>
                  <span>•</span>
                  <span>By {featured.author?.name || "Team Lead"}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Link
                  to="/videos/$videoId"
                  params={{ videoId: featured.id }}
                  className="btn btn-primary flex-1 py-2.5 font-bold shadow-glow"
                >
                  <Play className="h-4 w-4 fill-current" /> Watch Video
                </Link>
                <Link
                  to="/videos/$videoId"
                  params={{ videoId: featured.id }}
                  className="btn btn-outline py-2.5"
                >
                  <Share2 className="h-4 w-4" /> Share
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Category Pills Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <Filter className="h-4 w-4 text-muted-foreground shrink-0 mr-1" />
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
              category === cat
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Video Feed Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-foreground text-lg">
            {category === "All" ? "All Platform Videos" : category} ({filtered.length})
          </h3>
        </div>

        {filtered.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((video) => (
              <div
                key={video.id}
                className="group flex flex-col rounded-2xl border bg-card overflow-hidden shadow-card hover:-translate-y-1 transition duration-200"
              >
                <Link
                  to="/videos/$videoId"
                  params={{ videoId: video.id }}
                  className="relative aspect-video overflow-hidden"
                >
                  <div
                    className="absolute inset-0 flex items-center justify-center transition group-hover:scale-105"
                    style={{
                      background: `linear-gradient(135deg, oklch(0.60 0.18 ${video.hue}), oklch(0.42 0.22 ${video.hue + 35}))`,
                    }}
                  >
                    {video.blobUrl ? (
                      <video src={video.blobUrl} className="h-full w-full object-cover" muted />
                    ) : (
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-white/20 backdrop-blur-md text-white shadow-sm group-hover:bg-white/30 transition">
                        <Play className="h-6 w-6 fill-current translate-x-0.5" />
                      </span>
                    )}
                    {video.isSample && (
                      <span className="absolute left-2.5 top-2.5 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white uppercase backdrop-blur-sm">
                        Sample
                      </span>
                    )}
                    <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
                      {formatDuration(video.durationSec)}
                    </span>
                  </div>
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                      <span className="font-semibold text-primary">
                        {video.category || "General"}
                      </span>
                      <span>{formatDate(video.createdAt)}</span>
                    </div>
                    <Link
                      to="/videos/$videoId"
                      params={{ videoId: video.id }}
                      className="font-bold text-foreground text-sm line-clamp-2 hover:text-primary transition"
                    >
                      {video.title}
                    </Link>
                    {video.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                        {video.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <div className="grid h-6 w-6 place-items-center rounded-full bg-brand-gradient text-[10px] font-bold text-white">
                        {video.author?.name?.[0] || "U"}
                      </div>
                      <span className="truncate max-w-[110px]">
                        {video.author?.name || "Creator"}
                      </span>
                    </div>
                    <span className="font-medium text-foreground">
                      {(video.views || 0).toLocaleString()} views
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed bg-card/50 p-12 text-center space-y-3">
            <Compass className="mx-auto h-12 w-12 text-muted-foreground" />
            <h4 className="font-bold text-foreground">No matching videos found</h4>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              We couldn't find any videos matching "{query}" in the {category} category.
            </p>
            <button
              onClick={() => {
                setQuery("");
                setCategory("All");
              }}
              className="btn btn-primary text-xs"
            >
              Reset search & filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
