import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  Image as ImageIcon,
  FileText,
  UserCheck,
  Mic,
  Video,
  Download,
  UploadCloud,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Volume2,
  Scissors,
  Shirt,
  ShieldCheck,
  Compass,
  Sliders,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import {
  augmentSpeechRecording,
  evaluateBodyLanguageGuidance,
  renderProductPromoVideo,
  type ProductBgPreset,
} from "@/lib/product-video-compositor";
import { ATTIRE_PRESETS, type AttirePreset } from "@/lib/studio-effects";

export const Route = createFileRoute("/_shell/generate")({
  head: () => ({
    meta: [
      { title: "AI Video Studio & Product-to-Video — TRUSTGRID" },
      {
        name: "description",
        content:
          "Generate product promo videos with editable AI scripts, consented avatars, voice synthesis, speech augmentation, and body language guidance.",
      },
    ],
  }),
  component: AiVideoStudioPage,
});

type ProviderStatus = {
  script: { configured: boolean; provider: string | null; missingMessage?: string };
  voice: { configured: boolean; provider: string | null; missingMessage?: string };
  avatarVideo: { configured: boolean; provider: string | null; missingMessage?: string };
};

type AvatarItem = {
  id: string;
  name: string;
  category: "ready_made" | "custom_personal" | "authorized_resemblance" | "brand_presenter";
  attire: string;
  voiceId: string;
  consentGranted: boolean;
};

function AiVideoStudioPage() {
  const { user, uploadVideoFile } = useVideos();
  const nav = useNavigate();

  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [avatars, setAvatars] = useState<AvatarItem[]>([]);

  // Step 1: Product Inputs
  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productSpecs, setProductSpecs] = useState("");
  const [targetAudience, setTargetAudience] = useState("Product Teams & Decision Makers");
  const [durationSec, setDurationSec] = useState(12);
  const [language, setLanguage] = useState("English");
  const [productImages, setProductImages] = useState<Array<{ name: string; url: string }>>([]);
  const [brandLogoUrl, setBrandLogoUrl] = useState<string | undefined>(undefined);

  // Step 2: Script
  const [scriptText, setScriptText] = useState("");
  const [generatingScript, setGeneratingScript] = useState(false);

  // Step 3–5: Avatar, Background & Attire
  const [selectedAvatarId, setSelectedAvatarId] = useState("av-exec-1");
  const [customAvatarName, setCustomAvatarName] = useState("");
  const [customAvatarConsent, setCustomAvatarConsent] = useState(false);
  const [bgPreset, setBgPreset] = useState<ProductBgPreset>("studio");
  const [customBgUrl, setCustomBgUrl] = useState<string | undefined>(undefined);
  const [attire, setAttire] = useState<AttirePreset>("corporate");

  // Step 6: Voice Generation
  const [voiceId, setVoiceId] = useState("nova");
  const [voiceStyle, setVoiceStyle] = useState("professional");
  const [synthesizingVoice, setSynthesizingVoice] = useState(false);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | undefined>(undefined);

  // Step 7–9: Speech Augmentation & Body Language
  const [speechAnalysis, setSpeechAnalysis] = useState<{
    fillerCount: number;
    estimatedWpm: number;
    pacingAdvice: string;
    cleanedScript: string;
  } | null>(null);
  const [augOriginalUrl, setAugOriginalUrl] = useState<string | null>(null);
  const [augProcessedUrl, setAugProcessedUrl] = useState<string | null>(null);
  const [noiseReduction, setNoiseReduction] = useState(true);
  const [voiceClarity, setVoiceClarity] = useState(true);
  const [normalizeAudio, setNormalizeAudio] = useState(true);
  const [presenterPos, setPresenterPos] = useState<"left" | "center" | "right">("right");

  // Step 10: Video Generation, Preview & CMS Save
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [generatedVideo, setGeneratedVideo] = useState<{
    blob: Blob;
    url: string;
    mimeType: string;
    durationSec: number;
  } | null>(null);
  const [savingToCms, setSavingToCms] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const loadAiMeta = useCallback(async () => {
    try {
      const headers = user?.id ? { "x-user-id": user.id } : undefined;
      const [statusRes, avRes] = await Promise.all([
        fetch("/api/ai/providers/status", { credentials: "include", headers }),
        fetch("/api/ai/avatars", { credentials: "include", headers }),
      ]);
      if (statusRes.ok) setProviders((await statusRes.json()) as ProviderStatus);
      if (avRes.ok) {
        const d = (await avRes.json()) as { avatars: AvatarItem[] };
        setAvatars(d.avatars || []);
      }
    } catch {
      // Ignore network errors
    }
  }, [user?.id]);

  useEffect(() => {
    void loadAiMeta();
  }, [loadAiMeta]);

  const handleGenerateScript = async () => {
    if (!productName.trim()) {
      setNotice({ type: "error", text: "Enter a Product Name first." });
      return;
    }
    setGeneratingScript(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/script", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({
          productName,
          productDescription,
          productFeatures: productSpecs,
          targetAudience,
          durationSec,
          language,
        }),
      });
      const data = (await res.json()) as {
        configured: boolean;
        script?: string;
        missingMessage?: string;
      };
      if (!data.configured) {
        setNotice({
          type: "warning",
          text:
            data.missingMessage ||
            "AI Script API key is not configured on the server. Write or edit your script manually below.",
        });
        return;
      }
      if (data.script) {
        setScriptText(data.script);
        setNotice({
          type: "success",
          text: "AI script generated! Edit it below before rendering.",
        });
      }
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleSynthesizeVoice = async () => {
    if (!scriptText.trim()) {
      setNotice({ type: "error", text: "Enter or generate a script first." });
      return;
    }
    setSynthesizingVoice(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/voice", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(user?.id ? { "x-user-id": user.id } : {}),
        },
        body: JSON.stringify({ text: scriptText, voiceId, language, style: voiceStyle }),
      });
      const data = (await res.json()) as {
        configured: boolean;
        mimeType?: string;
        audioBase64?: string;
        missingMessage?: string;
      };
      if (!data.configured || !data.audioBase64) {
        setNotice({
          type: "warning",
          text: data.missingMessage || "AI Voice API key is not configured on the server.",
        });
        return;
      }
      const binStr = atob(data.audioBase64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const audioBlob = new Blob([bytes], { type: data.mimeType || "audio/mpeg" });
      if (voiceAudioUrl) URL.revokeObjectURL(voiceAudioUrl);
      setVoiceAudioUrl(URL.createObjectURL(audioBlob));
      setNotice({ type: "success", text: "AI voiceover synthesized and ready for preview!" });
    } finally {
      setSynthesizingVoice(false);
    }
  };

  const handleCreateCustomAvatar = async () => {
    if (!customAvatarName.trim()) return;
    setNotice(null);
    const res = await fetch("/api/ai/avatars", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(user?.id ? { "x-user-id": user.id } : {}),
      },
      body: JSON.stringify({
        name: customAvatarName,
        category: "authorized_resemblance",
        attire,
        voiceId,
        consentGranted: customAvatarConsent,
      }),
    });
    const data = (await res.json()) as { error?: string; avatar?: AvatarItem };
    if (!res.ok || !data.avatar) {
      setNotice({ type: "error", text: data.error || "Consent verification required." });
      return;
    }
    setCustomAvatarName("");
    setSelectedAvatarId(data.avatar.id);
    setNotice({ type: "success", text: `Authorized avatar "${data.avatar.name}" saved.` });
    await loadAiMeta();
  };

  const handleAnalyzeSpeech = async () => {
    const res = await fetch("/api/ai/speech-analyze", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: scriptText, durationSec }),
    });
    if (res.ok) {
      setSpeechAnalysis((await res.json()) as typeof speechAnalysis);
    }
  };

  const handleGenerateProductVideo = async () => {
    setRendering(true);
    setRenderProgress(0);
    setNotice(null);
    try {
      const selectedAv = avatars.find((a) => a.id === selectedAvatarId);
      const attireObj = ATTIRE_PRESETS.find((a) => a.id === attire);
      const result = await renderProductPromoVideo(
        {
          productName: productName || "Product Showcase",
          productDescription,
          productSpecs,
          scriptText,
          productImages,
          brandLogoUrl,
          backgroundPreset: bgPreset,
          customBgUrl,
          avatarName: selectedAv?.name || "Presenter",
          attireLabel: attireObj?.label || attire,
          audioUrl: voiceAudioUrl || augProcessedUrl || undefined,
          durationSec,
        },
        setRenderProgress,
      );
      if (generatedVideo?.url) URL.revokeObjectURL(generatedVideo.url);
      setGeneratedVideo({ ...result, url: URL.createObjectURL(result.blob) });
      setNotice({ type: "success", text: "Product promotional video rendered successfully!" });
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to render product video.",
      });
    } finally {
      setRendering(false);
    }
  };

  const handleSaveToCms = async () => {
    if (!generatedVideo) return;
    setSavingToCms(true);
    try {
      const ext = generatedVideo.mimeType.includes("mp4") ? "mp4" : "webm";
      const saved = await uploadVideoFile(generatedVideo.blob, {
        title: productName.trim() ? `${productName.trim()} — Promo` : "AI Product Video",
        description: productDescription || "Generated in TRUSTGRID AI Video Studio",
        category: "Product Walkthroughs",
        durationSec: generatedVideo.durationSec,
        visibility: "public",
        status: "Published",
        filename: `product-promo-${Date.now()}.${ext}`,
      });
      setTimeout(() => nav({ to: "/videos/$videoId", params: { videoId: saved.id } }), 550);
    } finally {
      setSavingToCms(false);
    }
  };

  const bodyGuidance = evaluateBodyLanguageGuidance("16:9", presenterPos);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            <span>InVideo-Style Product-to-Video & AI Studio</span>
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            AI Video Generation Studio
          </h1>
          <p className="text-sm text-muted-foreground">
            Product Images → AI Script → Consented Avatar → Background & Attire → Voiceover →
            Render, Edit & Export.
          </p>
        </div>
        <Link to="/editor" className="btn btn-outline text-xs">
          <Scissors className="h-3.5 w-3.5" /> Open Multitrack Editor
        </Link>
      </div>

      {/* Provider Configuration Status Banner */}
      {providers && (
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          {[
            { label: "AI Script Provider", st: providers.script },
            { label: "AI Voice Synthesis", st: providers.voice },
            { label: "External Avatar Video", st: providers.avatarVideo },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border bg-card p-3 shadow-xs">
              <div className="flex items-center justify-between font-bold">
                <span>{item.label}</span>
                <span className={item.st.configured ? "text-emerald-600" : "text-amber-600"}>
                  {item.st.configured ? `Ready (${item.st.provider})` : "Awaiting API Key"}
                </span>
              </div>
              {!item.st.configured && item.st.missingMessage && (
                <p className="mt-1 text-[11px] text-muted-foreground">{item.st.missingMessage}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
            notice.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
              : notice.type === "warning"
                ? "border-amber-500/40 bg-amber-500/10 text-amber-800"
                : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Workflow Steps */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Product Image to Video */}
          <section className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-primary" /> 1. Product Assets & Specifications
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="input-field text-xs"
                placeholder="Product Name *"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
              />
              <input
                className="input-field text-xs"
                placeholder="Target Audience"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
              />
            </div>
            <textarea
              className="input-field text-xs"
              rows={2}
              placeholder="Product description..."
              value={productDescription}
              onChange={(e) => setProductDescription(e.target.value)}
            />
            <input
              className="input-field text-xs"
              placeholder="Key specifications & features (comma separated)"
              value={productSpecs}
              onChange={(e) => setProductSpecs(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-outline text-xs cursor-pointer">
                <ImageIcon className="h-3.5 w-3.5" /> Upload Product Images ({productImages.length})
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setProductImages((prev) => [
                      ...prev,
                      ...files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })),
                    ]);
                  }}
                />
              </label>
              <label className="btn btn-outline text-xs cursor-pointer">
                Upload Brand Logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setBrandLogoUrl(URL.createObjectURL(f));
                  }}
                />
              </label>
            </div>
          </section>

          {/* 2. AI Script Generation */}
          <section className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" /> 2. AI Script Generation (Editable)
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="input-field py-1 text-xs w-28"
                >
                  <option>English</option>
                  <option>Spanish</option>
                  <option>French</option>
                  <option>German</option>
                  <option>Hindi</option>
                  <option>Tamil</option>
                </select>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value) || 12)}
                  className="input-field py-1 text-xs w-16"
                  title="Duration (seconds)"
                />
                <button
                  type="button"
                  disabled={generatingScript}
                  onClick={() => void handleGenerateScript()}
                  className="btn btn-primary py-1 text-xs"
                >
                  {generatingScript ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Generate Script"
                  )}
                </button>
              </div>
            </div>
            <textarea
              className="input-field text-xs"
              rows={4}
              placeholder="Write or generate your promotional script here..."
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
            />
          </section>

          {/* 3–5. Avatar, Background & Attire */}
          <section className="rounded-2xl border bg-card p-5 shadow-card space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-primary" /> 3. Consented Avatar, Background &
              Attire
            </h2>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold">AI Avatar</span>
                <select
                  value={selectedAvatarId}
                  onChange={(e) => setSelectedAvatarId(e.target.value)}
                  className="input-field text-xs"
                >
                  {avatars.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Background</span>
                <select
                  value={bgPreset}
                  onChange={(e) => setBgPreset(e.target.value as ProductBgPreset)}
                  className="input-field text-xs"
                >
                  <option value="studio">Studio</option>
                  <option value="office">Office</option>
                  <option value="home">Home</option>
                  <option value="corporate">Corporate</option>
                  <option value="outdoor">Outdoor</option>
                  <option value="custom">Custom Image</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold flex items-center gap-1">
                  <Shirt className="h-3 w-3" /> Attire
                </span>
                <select
                  value={attire}
                  onChange={(e) => setAttire(e.target.value as AttirePreset)}
                  className="input-field text-xs"
                >
                  {ATTIRE_PRESETS.filter((p) => p.id !== "none").map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {bgPreset === "custom" && (
              <input
                type="file"
                accept="image/*"
                className="text-xs"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setCustomBgUrl(URL.createObjectURL(f));
                }}
              />
            )}

            {/* Personal Likeness Consent Creation */}
            <div className="rounded-xl border bg-muted/30 p-3 space-y-2 text-xs">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Create Custom / Authorized Resemblance Avatar
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="input-field py-1 text-xs flex-1 min-w-[160px]"
                  placeholder="Custom presenter name"
                  value={customAvatarName}
                  onChange={(e) => setCustomAvatarName(e.target.value)}
                />
                <label className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <input
                    type="checkbox"
                    checked={customAvatarConsent}
                    onChange={(e) => setCustomAvatarConsent(e.target.checked)}
                  />
                  Explicit likeness consent granted
                </label>
                <button
                  type="button"
                  onClick={() => void handleCreateCustomAvatar()}
                  className="btn btn-outline py-1 text-xs"
                >
                  Save Avatar
                </button>
              </div>
            </div>
          </section>

          {/* 4. AI Voice Generation */}
          <section className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Mic className="h-4 w-4 text-primary" /> 4. AI Voice Generation & Preview
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="input-field py-1 w-32 text-xs"
              >
                <option value="nova">Nova</option>
                <option value="alloy">Alloy</option>
                <option value="echo">Echo</option>
                <option value="onyx">Onyx</option>
                <option value="shimmer">Shimmer</option>
              </select>
              <select
                value={voiceStyle}
                onChange={(e) => setVoiceStyle(e.target.value)}
                className="input-field py-1 w-32 text-xs"
              >
                <option value="professional">Professional</option>
                <option value="energetic">Energetic</option>
                <option value="calm">Calm</option>
                <option value="conversational">Conversational</option>
              </select>
              <button
                type="button"
                disabled={synthesizingVoice}
                onClick={() => void handleSynthesizeVoice()}
                className="btn btn-outline py-1 text-xs"
              >
                {synthesizingVoice ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Generate Voice"
                )}
              </button>
            </div>
            {voiceAudioUrl && <audio src={voiceAudioUrl} controls className="w-full h-9" />}
          </section>
        </div>

        {/* Right: Speech Augmentation, Body Language & Render/Export */}
        <div className="lg:col-span-5 space-y-5">
          {/* Render & Export */}
          <section className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Video className="h-4 w-4 text-primary" /> 5. Generate, Preview & Save Video
            </h2>
            <button
              type="button"
              disabled={rendering || productImages.length === 0}
              onClick={() => void handleGenerateProductVideo()}
              className="btn btn-primary w-full py-2.5 text-xs"
            >
              {rendering ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {rendering ? `Rendering Video ${renderProgress}%` : "Generate Product-to-Video"}
            </button>
            {generatedVideo && (
              <div className="space-y-3 pt-2">
                <video
                  src={generatedVideo.url}
                  controls
                  className="w-full rounded-xl bg-black max-h-56"
                />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={generatedVideo.url}
                    download={`product-promo.${generatedVideo.mimeType.includes("mp4") ? "mp4" : "webm"}`}
                    className="btn btn-outline text-xs py-1.5"
                  >
                    <Download className="h-3.5 w-3.5" /> Export
                  </a>
                  <button
                    type="button"
                    disabled={savingToCms}
                    onClick={() => void handleSaveToCms()}
                    className="btn btn-primary text-xs py-1.5"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    {savingToCms ? "Saving..." : "Save to CMS"}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Speech Augmentation & Filler-Word Detection */}
          <section className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-primary" /> Speech Augmentation (A/B Compare)
            </h2>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={noiseReduction}
                  onChange={(e) => setNoiseReduction(e.target.checked)}
                />
                Noise Reduction
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={voiceClarity}
                  onChange={(e) => setVoiceClarity(e.target.checked)}
                />
                Voice Clarity
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={normalizeAudio}
                  onChange={(e) => setNormalizeAudio(e.target.checked)}
                />
                Normalization
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-outline text-xs py-1 cursor-pointer">
                Enhance Audio / Recording
                <input
                  type="file"
                  accept="audio/*,video/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const origUrl = URL.createObjectURL(f);
                    setAugOriginalUrl(origUrl);
                    const res = await augmentSpeechRecording(origUrl, {
                      noiseReduction,
                      voiceClarity,
                      normalize: normalizeAudio,
                    });
                    setAugProcessedUrl(res.augmentedUrl);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => void handleAnalyzeSpeech()}
                className="btn btn-outline text-xs py-1"
              >
                <Sliders className="h-3.5 w-3.5" /> Detect Fillers & Pacing
              </button>
            </div>
            {augOriginalUrl && augProcessedUrl && (
              <div className="grid gap-2 text-xs pt-1">
                <div>
                  <p className="font-semibold text-[11px] text-muted-foreground">
                    Original (Preserved)
                  </p>
                  <audio src={augOriginalUrl} controls className="w-full h-8" />
                </div>
                <div>
                  <p className="font-semibold text-[11px] text-emerald-700">Augmented Output</p>
                  <audio src={augProcessedUrl} controls className="w-full h-8" />
                </div>
              </div>
            )}
            {speechAnalysis && (
              <div className="rounded-xl bg-muted/40 p-3 text-xs space-y-1">
                <p>
                  Fillers detected: <strong>{speechAnalysis.fillerCount}</strong> · Pace:{" "}
                  <strong>{speechAnalysis.estimatedWpm} WPM</strong>
                </p>
                <p className="text-muted-foreground">{speechAnalysis.pacingAdvice}</p>
              </div>
            )}
          </section>

          {/* Body Language Augmentation */}
          <section className="rounded-2xl border bg-card p-5 shadow-card space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Compass className="h-4 w-4 text-primary" /> Body Language & Framing
              </h2>
              <select
                value={presenterPos}
                onChange={(e) => setPresenterPos(e.target.value as "left" | "center" | "right")}
                className="input-field py-0.5 text-xs w-24"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
            <div className="text-xs space-y-1 text-muted-foreground">
              <p>
                Framing Score:{" "}
                <strong className="text-primary">{bodyGuidance.framingScore}/100</strong>
              </p>
              <p>
                • <strong>Camera:</strong> {bodyGuidance.cameraPositionTip}
              </p>
              <p>
                • <strong>Posture:</strong> {bodyGuidance.postureTip}
              </p>
              <p>
                • <strong>Gestures:</strong> {bodyGuidance.gestureTip}
              </p>
              <p>
                • <strong>Layout:</strong> {bodyGuidance.recommendedLayout}
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
