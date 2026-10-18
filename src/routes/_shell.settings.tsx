import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useVideos } from "@/lib/video-store";

export const Route = createFileRoute("/_shell/settings")({
  head: () => ({
    meta: [
      { title: "Settings — LoomClone" },
      { name: "description", content: "Manage your profile and recording preferences." },
      { property: "og:title", content: "Settings — LoomClone" },
      { property: "og:description", content: "Manage your profile and recording preferences." },
    ],
  }),
  component: Settings,
});

function Settings() {
  const { user, setUser } = useVideos();
  const nav = useNavigate();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saved, setSaved] = useState(false);
  const [quality, setQuality] = useState("1080p");
  const [countdown, setCountdown] = useState(true);

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
      <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-card">
        <h2 className="font-bold">Profile</h2>
        <label className="block space-y-1.5 text-sm font-medium"><span>Name</span><input className="input-field" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block space-y-1.5 text-sm font-medium"><span>Email</span><input className="input-field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button onClick={() => { setUser({ name, email }); setSaved(true); setTimeout(() => setSaved(false), 1500); }} className="btn btn-primary">
          {saved ? "Saved" : "Save changes"}
        </button>
      </section>
      <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-card">
        <h2 className="font-bold">Recording preferences</h2>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Preferred quality</span>
          <select className="input-field" value={quality} onChange={(e) => setQuality(e.target.value)}>
            <option>720p</option><option>1080p</option><option>4K</option>
          </select>
        </label>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={countdown} onChange={(e) => setCountdown(e.target.checked)} className="h-4 w-4 accent-primary" /> Show 3-second countdown
        </label>
        <p className="text-xs text-muted-foreground">Preferences are kept for this session only.</p>
      </section>
      <section className="flex items-center justify-between rounded-2xl border bg-card p-6 shadow-card">
        <div><h2 className="font-bold">Log out</h2><p className="text-sm text-muted-foreground">Return to the login screen.</p></div>
        <button onClick={() => { setUser(null); nav({ to: "/login" }); }} className="btn btn-outline">Log out</button>
      </section>
    </div>
  );
}
