import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  User,
  Sliders,
  Bell,
  ShieldCheck,
  Building2,
  Check,
  LogOut,
  Camera,
  Mic,
  Monitor,
  KeyRound,
  Laptop,
  Smartphone,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";

export const Route = createFileRoute("/_shell/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Loom Studio" },
      {
        name: "description",
        content: "Manage workspace profile, recording preferences, notifications, and security.",
      },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, updateProfile, logoutUser } = useVideos();
  const nav = useNavigate();

  const [activeTab, setActiveTab] = useState<
    "profile" | "workspace" | "recording" | "notifications" | "security"
  >("profile");

  // Profile Form State
  const [name, setName] = useState(user?.name ?? "Alex Morgan");
  const [email, setEmail] = useState(user?.email ?? "alex@example.com");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [organization, setOrganization] = useState(user?.organization ?? "Loom Studio Workspace");
  const [designation, setDesignation] = useState(
    user?.designation ?? user?.title ?? "Product Lead",
  );
  const [timezone, setTimezone] = useState(user?.timezone ?? "America/Los_Angeles (PST)");
  const [bio, setBio] = useState(
    user?.bio ?? "Building asynchronous video collaboration tools for remote teams.",
  );

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone ?? "");
    setOrganization(user.organization ?? "Loom Studio Workspace");
    setDesignation(user.designation ?? user.title ?? "Product Lead");
    if (user.timezone) setTimezone(user.timezone);
    if (user.bio) setBio(user.bio);
  }, [user]);

  // Workspace State
  const [workspaceName, setWorkspaceName] = useState("Acme Corp Engineering");
  const [defaultPrivacy, setDefaultPrivacy] = useState("public");

  // Recording Preferences State
  const [quality, setQuality] = useState("1080p");
  const [fps, setFps] = useState("60");
  const [countdown, setCountdown] = useState(true);
  const [noiseSuppression, setNoiseSuppression] = useState(true);

  // Notification Preferences
  const [notifComments, setNotifComments] = useState(true);
  const [notifProcessed, setNotifProcessed] = useState(true);
  const [notifWeeklyDigest, setNotifWeeklyDigest] = useState(false);

  // Security
  const [twoFactor, setTwoFactor] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      await updateProfile({
        name,
        phone,
        organization,
        designation,
        title: designation,
        timezone,
        bio,
      });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage your personal account, studio defaults, and workspace team preferences.
        </p>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 border border-emerald-300 p-3 text-xs font-bold text-emerald-700 animate-in fade-in duration-150">
          <Check className="h-4 w-4" />
          <span>Preferences updated and saved successfully!</span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex border-b text-xs font-bold gap-4 overflow-x-auto">
        {[
          { id: "profile", label: "Profile", icon: User },
          { id: "workspace", label: "Workspace", icon: Building2 },
          { id: "recording", label: "Recording Studio", icon: Sliders },
          { id: "notifications", label: "Notifications", icon: Bell },
          { id: "security", label: "Security & Sessions", icon: ShieldCheck },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`pb-3.5 relative transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === tab.id
                ? "text-primary border-b-2 border-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* TAB 1: PROFILE */}
        {activeTab === "profile" && (
          <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-card space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Personal Information
            </h2>

            <div className="flex items-center gap-4 pb-2 border-b">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-gradient text-xl font-bold text-white shadow-md">
                {name[0] || "U"}
              </div>
              <div>
                <p className="text-sm font-bold">{name}</p>
                <p className="text-xs text-muted-foreground">{email}</p>
                <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                  Role: {user?.role || "Creator"}
                </span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Full Name</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-field text-xs"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Email Address</span>
                <input
                  required
                  type="email"
                  value={email}
                  readOnly
                  className="input-field text-xs bg-muted/40"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Phone Number</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 234 5678"
                  className="input-field text-xs"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Organization</span>
                <input
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="input-field text-xs"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Designation / Role</span>
                <input
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="input-field text-xs"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Timezone</span>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="input-field text-xs font-mono"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs font-semibold">
              <span>Bio / Status</span>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="input-field text-xs font-sans leading-relaxed"
              />
            </label>
          </section>
        )}

        {/* TAB 2: WORKSPACE */}
        {activeTab === "workspace" && (
          <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-card space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Organization & Workspace Defaults
            </h2>

            <label className="block space-y-1.5 text-xs font-semibold">
              <span>Workspace Name</span>
              <input
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="input-field text-xs"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold">
              <span>Default Privacy for New Recordings</span>
              <select
                value={defaultPrivacy}
                onChange={(e) => setDefaultPrivacy(e.target.value)}
                className="input-field text-xs py-2"
              >
                <option value="public">Public — Anyone with the link can watch</option>
                <option value="unlisted">Unlisted — Hidden from search</option>
                <option value="private">Private — Creator only</option>
              </select>
            </label>

            <div className="p-4 rounded-2xl bg-muted/40 border text-xs text-muted-foreground space-y-1">
              <p className="font-bold text-foreground">Workspace Tier: Enterprise Pro</p>
              <p>50 GB Cloud Storage · Unlimited 4K Recordings · AI Transcriptions Included</p>
            </div>
          </section>
        )}

        {/* TAB 3: RECORDING STUDIO */}
        {activeTab === "recording" && (
          <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-card space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Studio Hardware & Recording Defaults
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Default Video Resolution</span>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                  className="input-field text-xs py-2"
                >
                  <option value="1080p">1080p (Full HD)</option>
                  <option value="720p">720p (HD)</option>
                  <option value="4K">4K (Ultra HD)</option>
                </select>
              </label>

              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Target Framerate</span>
                <select
                  value={fps}
                  onChange={(e) => setFps(e.target.value)}
                  className="input-field text-xs py-2"
                >
                  <option value="60">60 fps (Ultra smooth)</option>
                  <option value="30">30 fps (Standard)</option>
                </select>
              </label>
            </div>

            <div className="space-y-3 pt-2 border-t">
              <label className="flex items-center gap-3 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={countdown}
                  onChange={(e) => setCountdown(e.target.checked)}
                  className="rounded border-input accent-primary h-4 w-4"
                />
                <div>
                  <p className="text-foreground">Show 3-second countdown timer</p>
                  <p className="text-[11px] text-muted-foreground font-normal">
                    Displays visual numbers before recording starts to prepare your window.
                  </p>
                </div>
              </label>

              <label className="flex items-center gap-3 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={noiseSuppression}
                  onChange={(e) => setNoiseSuppression(e.target.checked)}
                  className="rounded border-input accent-primary h-4 w-4"
                />
                <div>
                  <p className="text-foreground">Microphone noise suppression</p>
                  <p className="text-[11px] text-muted-foreground font-normal">
                    Filters ambient room hum and keyboard clicks automatically.
                  </p>
                </div>
              </label>
            </div>
          </section>
        )}

        {/* TAB 4: NOTIFICATIONS */}
        {activeTab === "notifications" && (
          <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-card space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Email & In-App Notification Preferences
            </h2>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3.5 rounded-2xl border bg-muted/20 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-foreground">Comments on my videos</p>
                  <p className="text-[11px] text-muted-foreground">
                    Send alert when someone leaves feedback
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={notifComments}
                  onChange={(e) => setNotifComments(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-2xl border bg-muted/20 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-foreground">Video processing complete</p>
                  <p className="text-[11px] text-muted-foreground">
                    Notify when 1080p transcode and STT finish
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={notifProcessed}
                  onChange={(e) => setNotifProcessed(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-2xl border bg-muted/20 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-foreground">Weekly analytics digest</p>
                  <p className="text-[11px] text-muted-foreground">
                    Summary of video views and completion rates
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={notifWeeklyDigest}
                  onChange={(e) => setNotifWeeklyDigest(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </label>
            </div>
          </section>
        )}

        {/* TAB 5: SECURITY & SESSIONS */}
        {activeTab === "security" && (
          <div className="space-y-6">
            <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-card space-y-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Authentication & Two-Factor
              </h2>

              <div className="flex items-center justify-between p-4 rounded-2xl border bg-muted/20">
                <div>
                  <p className="text-xs font-bold text-foreground">
                    Two-Factor Authentication (2FA)
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Protect account with authenticator app
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTwoFactor(!twoFactor)}
                  className={`btn py-1.5 px-3 text-xs font-bold ${
                    twoFactor
                      ? "bg-emerald-500/10 text-emerald-700 border border-emerald-300"
                      : "btn-outline"
                  }`}
                >
                  {twoFactor ? "Enabled" : "Enable"}
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t">
                <span className="text-xs font-bold text-foreground">Active Signed-In Devices</span>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 rounded-xl border bg-card text-xs">
                    <div className="flex items-center gap-3">
                      <Laptop className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-bold">Windows Chrome (Current Session)</p>
                        <p className="text-[10px] text-muted-foreground">127.0.0.1 · Active Now</p>
                      </div>
                    </div>
                    <span className="rounded bg-emerald-500/10 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">
                      Current
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border bg-card text-xs">
                    <div className="flex items-center gap-3">
                      <Smartphone className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="font-bold">iPhone 16 Safari</p>
                        <p className="text-[10px] text-muted-foreground">Austin, US · 2 days ago</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="text-xs font-bold text-destructive hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-destructive/20 bg-destructive/5 p-6 shadow-card flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-destructive">Sign Out</h3>
                <p className="text-xs text-muted-foreground">
                  Terminate session and return to the login screen.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logoutUser();
                  nav({ to: "/login" });
                }}
                className="btn btn-outline text-destructive hover:bg-destructive/10 text-xs font-bold"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </section>
          </div>
        )}

        {/* Global Save Button Bar */}
        <div className="flex justify-end pt-2">
          <button type="submit" className="btn btn-primary px-8 py-3 text-xs font-bold shadow-glow">
            <Check className="h-4 w-4" /> Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
