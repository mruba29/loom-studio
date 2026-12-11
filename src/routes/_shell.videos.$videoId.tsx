import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Download,
  Link2,
  Star,
  Trash2,
  Info,
  Check,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Share2,
  Edit3,
  MessageSquare,
  FileText,
  Bookmark,
  Eye,
  Send,
  Sparkles,
  Code2,
  Lock,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Globe,
} from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { useVideos } from "@/lib/video-store";
import { formatDate, formatDuration } from "@/lib/videos";
import { EmptyState } from "@/components/video-card";

export const Route = createFileRoute("/_shell/videos/$videoId")({
  head: () => ({
    meta: [
      { title: "Watch Video — TRUSTGRID" },
      { name: "description", content: "Watch, share, and collaborate with async video messages." },
    ],
  }),
  component: VideoPlayerPage,
});

function VideoPlayerPage() {
  const { videoId } = Route.useParams();
  const { videos, toggleFavorite, remove, addComment, user, loading: storeLoading } = useVideos();
  const nav = useNavigate();

  const [fetchedVideo, setFetchedVideo] = useState<(typeof videos)[number] | null>(null);
  const [fetchState, setFetchState] = useState<"idle" | "loading" | "forbidden" | "not_found">(
    "idle",
  );

  const [copied, setCopied] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<"transcript" | "chapters" | "comments" | "analytics">(
    "transcript",
  );

  // Custom Player Controls state (for both blobUrl and simulated sample preview)
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [transcriptSearch, setTranscriptSearch] = useState("");
  const [newCommentText, setNewCommentText] = useState("");
  const [transcriptionState, setTranscriptionState] = useState<{
    status: "Not Started" | "Queued" | "Processing" | "Completed" | "Failed";
    language: string;
    error?: string | undefined;
    provider?: string | undefined;
    noSpeech: boolean;
    transcript: { time: number; text: string }[];
    speechAnalytics?: {
      totalWords: number;
      totalSentences: number;
      avgWordsPerSentence: number;
      speakingDurationSec: number;
      wordsPerMinute: number;
      transcriptText: string;
      disclaimer: string;
    } | null;
    sttConfigured: boolean | null;
  }>({
    status: "Not Started",
    language: "en",
    noSpeech: false,
    transcript: [],
    sttConfigured: null,
  });
  const [isTriggeringTranscription, setIsTriggeringTranscription] = useState(false);

  // Emoji Reactions State
  const [reactions, setReactions] = useState<{ [key: string]: number }>({
    "👍": 14,
    "🚀": 8,
    "💡": 12,
    "❤️": 5,
    "🔥": 9,
  });
  const [userReacted, setUserReacted] = useState<{ [key: string]: boolean }>({});

  const video = videos.find((v) => v.id === videoId) || fetchedVideo;
  const realVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!videoId || videos.some((v) => v.id === videoId) || storeLoading) return;
    let cancelled = false;
    setFetchState("loading");
    fetch(`/api/videos/${encodeURIComponent(videoId)}`, {
      credentials: "include",
      headers: user?.id ? { "x-user-id": user.id } : {},
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 403) {
          setFetchState("forbidden");
          return;
        }
        if (!res.ok) {
          setFetchState("not_found");
          return;
        }
        const data = (await res.json()) as {
          video?: (typeof videos)[number];
          playbackUrl?: string;
        };
        if (data.video) {
          setFetchedVideo({
            ...data.video,
            playbackUrl: data.playbackUrl || data.video.playbackUrl,
          });
          setFetchState("idle");
        } else {
          setFetchState("not_found");
        }
      })
      .catch(() => {
        if (!cancelled) setFetchState("not_found");
      });
    return () => {
      cancelled = true;
    };
  }, [videoId, videos, storeLoading, user?.id]);

  const fetchTranscriptStatus = useCallback(async () => {
    if (!videoId) return;
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/transcript`, {
        credentials: "include",
        headers: user?.id ? { "x-user-id": user.id } : {},
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        transcriptionStatus?: "Not Started" | "Queued" | "Processing" | "Completed" | "Failed";
        transcriptionLanguage?: string;
        transcriptionError?: string;
        transcriptionProvider?: string;
        transcriptionNoSpeech?: boolean;
        transcript?: { time: number; text: string }[];
        speechAnalytics?: {
          totalWords: number;
          totalSentences: number;
          avgWordsPerSentence: number;
          speakingDurationSec: number;
          wordsPerMinute: number;
          transcriptText: string;
          disclaimer: string;
        } | null;
        sttConfigured?: boolean;
      };
      setTranscriptionState({
        status: data.transcriptionStatus || "Not Started",
        language: data.transcriptionLanguage || "en",
        error: data.transcriptionError,
        provider: data.transcriptionProvider,
        noSpeech: !!data.transcriptionNoSpeech,
        transcript: Array.isArray(data.transcript) ? data.transcript : [],
        speechAnalytics: data.speechAnalytics ?? null,
        sttConfigured: typeof data.sttConfigured === "boolean" ? data.sttConfigured : null,
      });
    } catch {
      // Keep existing cached state if network unavailable
    }
  }, [videoId, user?.id]);

  useEffect(() => {
    void fetchTranscriptStatus();
  }, [fetchTranscriptStatus]);

  useEffect(() => {
    if (transcriptionState.status !== "Queued" && transcriptionState.status !== "Processing") {
      return;
    }
    const timer = window.setInterval(() => {
      void fetchTranscriptStatus();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [transcriptionState.status, fetchTranscriptStatus]);

  const handleStartOrRetryTranscription = async (languageOverride?: string) => {
    if (!video || video.isSample) return;
    setIsTriggeringTranscription(true);
    try {
      const lang = languageOverride || transcriptionState.language || "en";
      const res = await fetch(`/api/videos/${encodeURIComponent(video.id)}/transcribe`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({ language: lang }),
      });
      if (res.ok) {
        setTranscriptionState((prev) => ({
          ...prev,
          status: "Queued",
          language: lang,
          error: undefined,
        }));
      }
      await fetchTranscriptStatus();
    } finally {
      setIsTriggeringTranscription(false);
    }
  };

  if (!video) {
    if (storeLoading || fetchState === "loading") {
      return (
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading video…</span>
        </div>
      );
    }
    if (fetchState === "forbidden") {
      return (
        <EmptyState
          title="Private or Restricted Video"
          text="This video is private and can only be viewed by its owner or authorized administrators."
          action={
            <Link to="/login" className="btn btn-primary">
              Sign In to View
            </Link>
          }
        />
      );
    }
    return (
      <EmptyState
        title="Video not found"
        text="This video may have been deleted, or the link is no longer available."
        action={
          <Link to="/videos" className="btn btn-primary">
            Back to My Videos
          </Link>
        }
      />
    );
  }

  const ext = video.mimeType?.includes("mp4") ? "mp4" : "webm";
  const duration = video.durationSec || 60;

  const copyLink = async () => {
    if (typeof window !== "undefined") {
      await navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyEmbed = async () => {
    const embedCode = `<iframe src="${typeof window !== "undefined" ? window.location.href : ""}" width="640" height="360" frameborder="0" allowfullscreen></iframe>`;
    await navigator.clipboard?.writeText(embedCode);
    setEmbedCopied(true);
    setTimeout(() => setEmbedCopied(false), 2000);
  };

  const handleSeek = (targetSec: number) => {
    const clamped = Math.max(0, Math.min(targetSec, duration));
    setCurrentTimeSec(clamped);
    if (realVideoRef.current) {
      realVideoRef.current.currentTime = clamped;
    }
  };

  const togglePlay = () => {
    if (realVideoRef.current) {
      if (isPlaying) {
        realVideoRef.current.pause();
      } else {
        realVideoRef.current.play();
      }
    }
    setIsPlaying(!isPlaying);
  };

  const handleEmojiClick = (emoji: string) => {
    setUserReacted((prev) => {
      const active = !prev[emoji];
      setReactions((r) => ({
        ...r,
        [emoji]: (r[emoji] || 0) + (active ? 1 : -1),
      }));
      return { ...prev, [emoji]: active };
    });
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    addComment(video.id, newCommentText.trim(), Math.floor(currentTimeSec));
    setNewCommentText("");
  };

  const activeTranscript =
    transcriptionState.transcript.length > 0
      ? transcriptionState.transcript
      : video.transcript || [];
  const effectiveTranscriptionStatus =
    video.isSample && activeTranscript.length > 0
      ? "Completed"
      : transcriptionState.status !== "Not Started"
        ? transcriptionState.status
        : video.transcriptionStatus || (activeTranscript.length > 0 ? "Completed" : "Not Started");
  const canManageTranscription =
    !video.isSample &&
    (user?.role === "admin" || user?.role === "moderator" || video.ownerId === user?.id);

  const filteredTranscript = activeTranscript.filter((item) =>
    item.text.toLowerCase().includes(transcriptSearch.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      {/* Back Button & Action Header */}
      <div className="flex items-center justify-between">
        <Link
          to="/videos"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition"
        >
          <ArrowLeft className="h-4 w-4" /> My Videos
        </Link>

        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleFavorite(video.id)}
            className={`btn btn-outline py-1.5 px-3 text-xs font-semibold ${
              video.favorite ? "border-primary text-primary bg-primary/5" : ""
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${video.favorite ? "fill-current text-primary" : ""}`} />
            <span>{video.favorite ? "Favorited" : "Favorite"}</span>
          </button>

          <button onClick={copyLink} className="btn btn-outline py-1.5 px-3 text-xs font-semibold">
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "URL Copied!" : "Copy URL"}</span>
          </button>

          <button
            onClick={() => setShareModalOpen(true)}
            className="btn btn-primary py-1.5 px-3 text-xs font-semibold shadow-glow"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>

          <Link
            to="/videos/$videoId/edit"
            params={{ videoId: video.id }}
            className="btn btn-outline py-1.5 px-3 text-xs font-semibold"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit</span>
          </Link>

          <button
            onClick={() => setDeleteModalOpen(true)}
            className="btn btn-ghost py-1.5 px-2.5 text-xs text-destructive hover:bg-destructive/10"
            aria-label="Delete video"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Main Player & Interactive Tabs Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Custom Video Player Canvas */}
          <div className="relative aspect-video w-full overflow-hidden rounded-3xl border bg-black shadow-2xl flex flex-col justify-between group">
            {!video.visibility ||
            video.visibility !== "private" ||
            user?.role === "super_admin" ||
            user?.role === "admin" ||
            video.ownerId === user?.id ||
            video.author?.id === user?.id ? (
              video.blobUrl || video.playbackUrl || (video.storageKey && !video.isSample) ? (
                <video
                  ref={realVideoRef}
                  src={video.blobUrl || video.playbackUrl || `/api/videos/${video.id}/playback`}
                  controls
                  playsInline
                  className="h-full w-full object-contain"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) =>
                    setCurrentTimeSec((e.target as HTMLVideoElement).currentTime)
                  }
                />
              ) : (
                // Interactive Sample Preview Player with full controls
                <div
                  className="relative h-full w-full flex flex-col justify-between p-6 select-none"
                  style={{
                    background: `linear-gradient(135deg, oklch(0.50 0.20 ${video.hue}), oklch(0.28 0.25 ${video.hue + 40}))`,
                  }}
                >
                  {/* Top Overlay Badge */}
                  <div className="flex items-center justify-between text-white/90">
                    <span className="rounded-md bg-black/50 px-2.5 py-1 text-xs font-bold uppercase backdrop-blur-md">
                      Sample Preview Mode
                    </span>
                    <span className="rounded-md bg-black/50 px-2.5 py-1 text-xs font-medium backdrop-blur-md">
                      1080p · 60fps
                    </span>
                  </div>

                  {/* Center Play/Pause button */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <button
                      onClick={togglePlay}
                      className="pointer-events-auto grid h-20 w-20 place-items-center rounded-full bg-white/20 hover:bg-white/30 text-white backdrop-blur-md shadow-2xl transition duration-200 group-hover:scale-110"
                    >
                      {isPlaying ? (
                        <Pause className="h-10 w-10 fill-current" />
                      ) : (
                        <Play className="h-10 w-10 fill-current translate-x-1" />
                      )}
                    </button>
                  </div>

                  {/* Bottom Player Controls Bar */}
                  <div className="mt-auto space-y-2 rounded-2xl bg-black/60 p-3 backdrop-blur-md text-white">
                    {/* Scrubber timeline */}
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono font-medium">
                        {formatDuration(Math.floor(currentTimeSec))}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={duration}
                        value={currentTimeSec}
                        onChange={(e) => handleSeek(Number(e.target.value))}
                        className="flex-1 accent-primary h-1.5 bg-white/30 rounded-lg cursor-pointer"
                      />
                      <span className="text-xs font-mono font-medium text-white/70">
                        {formatDuration(duration)}
                      </span>
                    </div>

                    {/* Playback action buttons */}
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <div className="flex items-center gap-3">
                        <button onClick={togglePlay} className="hover:text-primary transition">
                          {isPlaying ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4 fill-current" />
                          )}
                        </button>
                        <button
                          onClick={() => setIsMuted(!isMuted)}
                          className="hover:text-primary transition"
                        >
                          {isMuted ? (
                            <VolumeX className="h-4 w-4" />
                          ) : (
                            <Volume2 className="h-4 w-4" />
                          )}
                        </button>
                        <span className="text-white/50">|</span>
                        {/* Playback speed selector */}
                        <div className="flex items-center gap-1 font-mono">
                          {[1, 1.25, 1.5, 2].map((speed) => (
                            <button
                              key={speed}
                              onClick={() => setPlaybackSpeed(speed)}
                              className={`rounded px-1.5 py-0.5 text-[11px] ${
                                playbackSpeed === speed
                                  ? "bg-primary text-white font-bold"
                                  : "text-white/70 hover:text-white"
                              }`}
                            >
                              {speed}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() => alert("Full screen preview requested.")}
                        className="hover:text-primary transition"
                      >
                        <Maximize2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            ) : (
              <div className="relative h-full w-full flex flex-col items-center justify-center p-6 text-center bg-black/95 text-white space-y-3">
                <div className="h-16 w-16 rounded-full bg-destructive/20 border border-destructive/40 grid place-items-center text-destructive">
                  <Lock className="h-8 w-8" />
                </div>
                <div className="max-w-md space-y-1">
                  <p className="text-lg font-bold text-white">Private Video Restricted</p>
                  <p className="text-xs text-white/70">
                    This video is set to private. You must be signed in as the owner or an
                    administrator to view and play this recording.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Video Metadata Header */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h1 className="text-2xl font-black text-foreground tracking-tight sm:text-3xl">
                {video.title}
              </h1>
              <span className="self-start rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 capitalize border border-emerald-300">
                {video.visibility || "Public"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="grid h-6 w-6 place-items-center rounded-full bg-brand-gradient text-[10px] font-bold text-white">
                  {video.author?.name?.[0] || "U"}
                </div>
                <span className="font-semibold text-foreground">
                  {video.author?.name || "Workspace Member"}
                </span>
              </div>
              <span>•</span>
              <span>{formatDate(video.createdAt)}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                {(video.views || 0).toLocaleString()} views
              </span>
            </div>

            {video.description && (
              <p className="text-sm text-muted-foreground leading-relaxed pt-1">
                {video.description}
              </p>
            )}

            {/* Category & Tags */}
            {(video.category || (video.tags && video.tags.length > 0)) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {video.category && (
                  <span className="rounded-full bg-muted px-3 py-0.5 text-xs font-semibold text-foreground border">
                    {video.category}
                  </span>
                )}
                {(video.tags || []).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Quick Emoji Reaction Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Reactions:</span>
              {Object.entries(reactions).map(([emoji, count]) => (
                <button
                  key={emoji}
                  onClick={() => handleEmojiClick(emoji)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition ${
                    userReacted[emoji]
                      ? "bg-primary/10 border-primary text-primary"
                      : "bg-card hover:bg-muted text-foreground"
                  }`}
                >
                  <span>{emoji}</span>
                  <span>{count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tabbed Interactive Section */}
          <div className="space-y-4 pt-4 border-t">
            <div className="flex border-b text-sm font-semibold gap-6 overflow-x-auto">
              <button
                onClick={() => setActiveTab("transcript")}
                className={`pb-3 relative transition flex items-center gap-2 ${
                  activeTab === "transcript"
                    ? "text-primary border-b-2 border-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>Transcript</span>
              </button>
              <button
                onClick={() => setActiveTab("chapters")}
                className={`pb-3 relative transition flex items-center gap-2 ${
                  activeTab === "chapters"
                    ? "text-primary border-b-2 border-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Bookmark className="h-4 w-4" />
                <span>Chapters ({video.chapters?.length || 0})</span>
              </button>
              <button
                onClick={() => setActiveTab("comments")}
                className={`pb-3 relative transition flex items-center gap-2 ${
                  activeTab === "comments"
                    ? "text-primary border-b-2 border-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                <span>Comments ({(video.comments || []).length})</span>
              </button>
              <button
                onClick={() => setActiveTab("analytics")}
                className={`pb-3 relative transition flex items-center gap-2 ${
                  activeTab === "analytics"
                    ? "text-primary border-b-2 border-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Eye className="h-4 w-4" />
                <span>Analytics & Specs</span>
              </button>
            </div>

            {/* TAB 1: TRANSCRIPT */}
            {activeTab === "transcript" && (
              <div className="space-y-4 rounded-2xl border bg-card p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Speech-to-Text Transcript
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                        effectiveTranscriptionStatus === "Completed"
                          ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                          : effectiveTranscriptionStatus === "Processing" ||
                              effectiveTranscriptionStatus === "Queued"
                            ? "bg-amber-500/10 text-amber-700 border-amber-500/30"
                            : effectiveTranscriptionStatus === "Failed"
                              ? "bg-destructive/10 text-destructive border-destructive/30"
                              : "bg-muted text-muted-foreground border-border"
                      }`}
                    >
                      {(effectiveTranscriptionStatus === "Queued" ||
                        effectiveTranscriptionStatus === "Processing") && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      {effectiveTranscriptionStatus}
                    </span>
                    {transcriptionState.provider && (
                      <span className="text-[11px] text-muted-foreground">
                        via {transcriptionState.provider}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManageTranscription && (
                      <>
                        <label className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Globe className="h-3.5 w-3.5" />
                          <select
                            aria-label="Transcription language"
                            value={transcriptionState.language}
                            onChange={(e) =>
                              setTranscriptionState((prev) => ({
                                ...prev,
                                language: e.target.value,
                              }))
                            }
                            className="input-field py-1 px-2 text-xs"
                          >
                            <option value="auto">Auto-detect</option>
                            <option value="en">English (en)</option>
                            <option value="es">Spanish (es)</option>
                            <option value="fr">French (fr)</option>
                            <option value="de">German (de)</option>
                            <option value="pt">Portuguese (pt)</option>
                            <option value="it">Italian (it)</option>
                            <option value="nl">Dutch (nl)</option>
                            <option value="hi">Hindi (hi)</option>
                            <option value="ja">Japanese (ja)</option>
                            <option value="ko">Korean (ko)</option>
                            <option value="zh">Chinese (zh)</option>
                            <option value="ar">Arabic (ar)</option>
                          </select>
                        </label>
                        <button
                          type="button"
                          disabled={
                            isTriggeringTranscription ||
                            effectiveTranscriptionStatus === "Queued" ||
                            effectiveTranscriptionStatus === "Processing"
                          }
                          onClick={() => void handleStartOrRetryTranscription()}
                          className="btn btn-outline py-1 px-2.5 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${isTriggeringTranscription ? "animate-spin" : ""}`}
                          />
                          {effectiveTranscriptionStatus === "Failed"
                            ? "Retry"
                            : effectiveTranscriptionStatus === "Completed"
                              ? "Re-transcribe"
                              : "Transcribe"}
                        </button>
                      </>
                    )}
                    <input
                      type="text"
                      placeholder="Search in transcript…"
                      value={transcriptSearch}
                      onChange={(e) => setTranscriptSearch(e.target.value)}
                      className="input-field max-w-[200px] py-1 text-xs"
                    />
                  </div>
                </div>

                {/* Speech Analytics Summary (Module 6) */}
                {(transcriptionState.speechAnalytics || video.speechAnalytics) && (
                  <div className="rounded-xl border bg-muted/30 p-3.5 space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                      <div className="rounded-lg bg-card p-2 border">
                        <span className="block text-[10px] text-muted-foreground font-semibold">
                          Total Words
                        </span>
                        <span className="text-sm font-black">
                          {
                            (transcriptionState.speechAnalytics || video.speechAnalytics)!
                              .totalWords
                          }
                        </span>
                      </div>
                      <div className="rounded-lg bg-card p-2 border">
                        <span className="block text-[10px] text-muted-foreground font-semibold">
                          Total Sentences
                        </span>
                        <span className="text-sm font-black">
                          {
                            (transcriptionState.speechAnalytics || video.speechAnalytics)!
                              .totalSentences
                          }
                        </span>
                      </div>
                      <div className="rounded-lg bg-card p-2 border">
                        <span className="block text-[10px] text-muted-foreground font-semibold">
                          Avg Words / Sent
                        </span>
                        <span className="text-sm font-black">
                          {
                            (transcriptionState.speechAnalytics || video.speechAnalytics)!
                              .avgWordsPerSentence
                          }
                        </span>
                      </div>
                      <div className="rounded-lg bg-card p-2 border">
                        <span className="block text-[10px] text-muted-foreground font-semibold">
                          Speaking Duration
                        </span>
                        <span className="text-sm font-black">
                          {formatDuration(
                            (transcriptionState.speechAnalytics || video.speechAnalytics)!
                              .speakingDurationSec,
                          )}
                        </span>
                      </div>
                      <div className="rounded-lg bg-card p-2 border">
                        <span className="block text-[10px] text-muted-foreground font-semibold">
                          Words / Min
                        </span>
                        <span className="text-sm font-black">
                          {
                            (transcriptionState.speechAnalytics || video.speechAnalytics)!
                              .wordsPerMinute
                          }
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {(transcriptionState.speechAnalytics || video.speechAnalytics)!.disclaimer}
                    </p>
                  </div>
                )}

                {(effectiveTranscriptionStatus === "Queued" ||
                  effectiveTranscriptionStatus === "Processing") && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-800">
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>
                      {effectiveTranscriptionStatus === "Queued"
                        ? "Transcription job queued in background…"
                        : "Extracting audio and converting speech to text…"}
                    </span>
                  </div>
                )}

                {effectiveTranscriptionStatus === "Failed" && (
                  <div className="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5 text-xs text-destructive">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        {transcriptionState.sttConfigured === false
                          ? "Awaiting Speech-to-Text API Configuration"
                          : "Transcription Failed"}
                      </span>
                    </div>
                    <p className="text-foreground/80">
                      {transcriptionState.error ||
                        "Unable to complete speech-to-text transcription."}
                    </p>
                  </div>
                )}

                <div className="space-y-2 max-h-72 overflow-y-auto pr-2 divide-y">
                  {filteredTranscript.length > 0 ? (
                    filteredTranscript.map((line, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 py-2.5 hover:bg-muted/40 rounded-xl px-2 transition group"
                      >
                        <button
                          onClick={() => handleSeek(line.time)}
                          className="shrink-0 rounded-lg bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary hover:bg-primary hover:text-white transition"
                        >
                          {formatDuration(line.time)}
                        </button>
                        <p className="text-sm text-foreground/90 leading-relaxed">{line.text}</p>
                      </div>
                    ))
                  ) : effectiveTranscriptionStatus === "Completed" &&
                    transcriptionState.noSpeech ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      Audio processed — no audible speech was detected in this video.
                    </div>
                  ) : transcriptSearch.trim() ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      No transcript lines match "{transcriptSearch}".
                    </div>
                  ) : (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      {effectiveTranscriptionStatus === "Not Started"
                        ? "Transcription has not started for this video yet."
                        : "Transcript will appear here once processing completes."}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: CHAPTERS */}
            {activeTab === "chapters" && (
              <div className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Video Chapters
                </h3>
                <div className="space-y-2">
                  {video.chapters && video.chapters.length > 0 ? (
                    video.chapters.map((chap, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSeek(chap.time)}
                        className="flex w-full items-center justify-between p-3 rounded-xl border hover:border-primary hover:bg-primary/5 transition text-left"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                            {formatDuration(chap.time)}
                          </span>
                          <span className="text-sm font-semibold text-foreground">
                            {chap.title}
                          </span>
                        </div>
                        <Play className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground py-4 text-center">
                      No chapters defined for this recording.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: COMMENTS */}
            {activeTab === "comments" && (
              <div className="rounded-2xl border bg-card p-5 shadow-card space-y-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Timeline Comments & Feedback
                </h3>

                {/* Add new comment form */}
                <form onSubmit={handleCommentSubmit} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      required
                      placeholder={`Comment at ${formatDuration(Math.floor(currentTimeSec))}…`}
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      className="input-field text-sm"
                    />
                    <button type="submit" className="btn btn-primary px-4 shadow-sm shrink-0">
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Your comment will automatically link to the current player timestamp (
                    {formatDuration(Math.floor(currentTimeSec))}).
                  </p>
                </form>

                {/* Comments List */}
                <div className="space-y-3 pt-2">
                  {video.comments && video.comments.length > 0 ? (
                    video.comments.map((comment) => (
                      <div
                        key={comment.id}
                        className="p-3.5 rounded-xl border bg-muted/20 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="grid h-6 w-6 place-items-center rounded-full bg-brand-gradient text-[10px] font-bold text-white">
                              {comment.avatar || "U"}
                            </div>
                            <span className="font-bold text-xs">{comment.author}</span>
                            {comment.timestamp !== undefined && (
                              <button
                                onClick={() => handleSeek(comment.timestamp!)}
                                className="font-mono text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.2 rounded"
                              >
                                @ {formatDuration(comment.timestamp)}
                              </button>
                            )}
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {comment.createdAt}
                          </span>
                        </div>
                        <p className="text-xs text-foreground/90 pl-8">{comment.text}</p>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-xs text-muted-foreground">
                      No comments yet. Be the first to start the conversation!
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: ANALYTICS */}
            {activeTab === "analytics" && (
              <div className="rounded-2xl border bg-card p-5 shadow-card space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Video Specifications & Performance
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-muted/40 border">
                    <p className="text-muted-foreground">Resolution</p>
                    <p className="font-bold text-sm text-foreground mt-0.5">1080p (Full HD)</p>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/40 border">
                    <p className="text-muted-foreground">Frame Rate</p>
                    <p className="font-bold text-sm text-foreground mt-0.5">60 fps</p>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/40 border">
                    <p className="text-muted-foreground">Format / Codec</p>
                    <p className="font-bold text-sm text-foreground mt-0.5">
                      {video.mimeType || "VP9 / Opus"}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/40 border">
                    <p className="text-muted-foreground">Avg. Completion</p>
                    <p className="font-bold text-sm text-foreground mt-0.5">84.2%</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Sharing & Download Box */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-3xl border bg-card p-6 shadow-card space-y-5">
            <div>
              <h2 className="text-lg font-bold text-foreground">Share this video</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Anyone with this link can watch without registering.
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">Public Link</span>
              <div className="flex gap-2">
                <input
                  readOnly
                  className="input-field min-w-0 text-xs font-mono"
                  value={typeof window !== "undefined" ? window.location.href : ""}
                />
                <button onClick={copyLink} className="btn btn-primary shrink-0 text-xs font-bold">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">Embed HTML</span>
              <div className="flex gap-2">
                <input
                  readOnly
                  className="input-field min-w-0 text-xs font-mono"
                  value={`<iframe src="${typeof window !== "undefined" ? window.location.href : ""}" width="640" height="360" allowfullscreen></iframe>`}
                />
                <button
                  onClick={copyEmbed}
                  className="btn btn-outline shrink-0 text-xs font-semibold"
                >
                  {embedCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Code2 className="h-3.5 w-3.5" />
                  )}
                  {embedCopied ? "Copied" : "Embed"}
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-primary/5 p-3.5 border border-primary/10 text-xs text-muted-foreground flex items-start gap-2.5">
              <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>
                Local in-memory video files play inside your current tab. Permanent cloud sharing
                connects in the next backend phase.
              </span>
            </div>

            {video.blobUrl ? (
              <a
                href={video.blobUrl}
                download={`${video.title || "recording"}.${ext}`}
                className="btn btn-outline w-full py-2.5 font-semibold"
              >
                <Download className="h-4 w-4" /> Download Local File
              </a>
            ) : (
              <button
                disabled
                className="btn btn-outline w-full py-2.5 font-semibold text-muted-foreground"
              >
                <Download className="h-4 w-4" /> Download (Sample Demo)
              </button>
            )}

            <button
              onClick={() => setDeleteModalOpen(true)}
              className="btn btn-ghost w-full py-2 text-xs text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" /> Delete Video
            </button>
          </div>
        </aside>
      </div>

      {/* Share Modal Dialog */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs"
            onClick={() => setShareModalOpen(false)}
          />
          <div className="relative w-full max-w-lg rounded-3xl border bg-card p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <h3 className="text-xl font-bold">Share Video</h3>
            <p className="text-xs text-muted-foreground">
              Send this recording directly to teammates or copy an embed code for documentation.
            </p>

            <div className="space-y-3 pt-2">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Copy Shareable URL</span>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={typeof window !== "undefined" ? window.location.href : ""}
                    className="input-field text-xs font-mono"
                  />
                  <button onClick={copyLink} className="btn btn-primary text-xs shrink-0 font-bold">
                    {copied ? "Copied!" : "Copy Link"}
                  </button>
                </div>
              </label>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Send to Email</span>
                <input placeholder="teammate@company.com" className="input-field text-xs" />
              </label>
            </div>

            <div className="flex justify-end pt-3">
              <button
                onClick={() => setShareModalOpen(false)}
                className="btn btn-outline text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs"
            onClick={() => setDeleteModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-3xl border bg-card p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-destructive">Delete this recording?</h3>
            <p className="text-xs text-muted-foreground">
              Are you sure you want to delete{" "}
              <strong className="text-foreground">"{video.title}"</strong>? This action cannot be
              undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setDeleteModalOpen(false)} className="btn btn-outline text-xs">
                Cancel
              </button>
              <button
                onClick={() => {
                  remove(video.id);
                  setDeleteModalOpen(false);
                  nav({ to: "/videos" });
                }}
                className="btn btn-danger text-xs font-bold"
              >
                Permanently Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
