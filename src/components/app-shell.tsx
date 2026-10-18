import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Video, Share2, Star, Settings, Menu, X, Circle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Logo } from "./logo";
import { useVideos } from "@/lib/video-store";

const nav = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/videos", label: "My Videos", icon: Video },
  { to: "/shared", label: "Shared Videos", icon: Share2 },
  { to: "/favorites", label: "Favorites", icon: Star },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { user } = useVideos();

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center justify-between px-2">
        <Logo />
        <button className="btn btn-ghost p-2 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>
      <Link to="/record" onClick={() => setOpen(false)} className="btn btn-primary w-full">
        <Circle className="h-4 w-4 fill-current" /> New recording
      </Link>
      <nav className="flex flex-col gap-1">
        {nav.map((n) => {
          const active = path === n.to || (n.to === "/videos" && path.startsWith("/videos/"));
          return (
            <Link
              key={n.to}
              to={n.to}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex items-center gap-3 rounded-xl border p-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-gradient text-sm font-bold text-primary-foreground">
          {user?.name[0] ?? "?"}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{user?.name ?? "Guest"}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-muted/40">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r bg-background lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-overlay" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-64 bg-background">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b bg-background px-4 lg:hidden">
          <button className="btn btn-ghost p-2" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <Logo />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
