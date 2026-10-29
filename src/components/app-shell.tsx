import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Compass,
  Video,
  Share2,
  Star,
  Settings,
  Menu,
  X,
  Circle,
  Bell,
  ShieldAlert,
  Users,
  Clapperboard,
  Server,
  KeyRound,
  FileText,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Logo } from "./logo";
import { useVideos } from "@/lib/video-store";
import type { UserRole } from "@/lib/videos";

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { user, setRole, notifications } = useVideos();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentRole = user?.role || "creator";

  const primaryNav = [
    {
      to: "/dashboard",
      label: "Dashboard",
      icon: Home,
      roles: ["admin", "creator", "moderator", "viewer"],
    },
    {
      to: "/portal",
      label: "Video Portal",
      icon: Compass,
      roles: ["admin", "creator", "moderator", "viewer"],
    },
    {
      to: "/record",
      label: "Recorder Studio",
      icon: Circle,
      roles: ["admin", "creator"],
      badge: "Live",
    },
    { to: "/videos", label: "My Videos", icon: Video, roles: ["admin", "creator"] },
    {
      to: "/shared",
      label: "Shared Videos",
      icon: Share2,
      roles: ["admin", "creator", "moderator", "viewer"],
    },
    {
      to: "/favorites",
      label: "Favorites",
      icon: Star,
      roles: ["admin", "creator", "moderator", "viewer"],
    },
    {
      to: "/notifications",
      label: "Notifications",
      icon: Bell,
      roles: ["admin", "creator", "moderator", "viewer"],
      count: unreadCount,
    },
  ];

  const adminNav = [
    {
      to: "/admin/moderation",
      label: "Review Queue",
      icon: ShieldAlert,
      roles: ["admin", "moderator"],
      badge: "Queue",
    },
    { to: "/admin/users", label: "User Management", icon: Users, roles: ["admin"] },
    { to: "/admin/videos", label: "Video Management", icon: Clapperboard, roles: ["admin"] },
    { to: "/admin/jobs", label: "Processing Jobs", icon: Server, roles: ["admin"] },
    { to: "/admin/roles", label: "Roles & Permissions", icon: KeyRound, roles: ["admin"] },
    {
      to: "/admin/audit-logs",
      label: "Reports & Audit Logs",
      icon: FileText,
      roles: ["admin", "moderator"],
    },
  ];

  const availablePrimary = primaryNav.filter((item) => item.roles.includes(currentRole));
  const availableAdmin = adminNav.filter((item) => item.roles.includes(currentRole));

  const roleColors: Record<UserRole, string> = {
    admin: "bg-purple-500/10 text-purple-700 border-purple-300 dark:text-purple-300",
    creator: "bg-blue-500/10 text-blue-700 border-blue-300 dark:text-blue-300",
    moderator: "bg-amber-500/10 text-amber-700 border-amber-300 dark:text-amber-300",
    viewer: "bg-emerald-500/10 text-emerald-700 border-emerald-300 dark:text-emerald-300",
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-5 p-4 overflow-y-auto">
      <div className="flex items-center justify-between px-2">
        <Logo />
        <button
          className="btn btn-ghost p-2 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {(currentRole === "admin" || currentRole === "creator") && (
        <Link
          to="/record"
          onClick={() => setOpen(false)}
          className="btn btn-primary w-full shadow-glow py-2.5 font-semibold text-sm"
        >
          <Circle className="h-4 w-4 fill-current animate-pulse text-recording" />
          <span>New recording</span>
        </Link>
      )}

      {/* Main Navigation */}
      <div className="space-y-1">
        <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
          Studio & Portal
        </p>
        <nav className="flex flex-col gap-0.5">
          {availablePrimary.map((n) => {
            const active =
              path === n.to ||
              (n.to === "/videos" && (path === "/videos" || path.startsWith("/videos/")));
            return (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-accent text-accent-foreground font-semibold shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <div className="flex items-center gap-3">
                  <n.icon className={`h-4 w-4 ${active ? "text-primary" : ""}`} />
                  <span>{n.label}</span>
                </div>
                {n.count && n.count > 0 ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                    {n.count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Admin / Moderator Navigation */}
      {availableAdmin.length > 0 && (
        <div className="space-y-1 pt-2 border-t">
          <div className="flex items-center justify-between px-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
              Platform Administration
            </p>
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
              {currentRole.toUpperCase()}
            </span>
          </div>
          <nav className="flex flex-col gap-0.5">
            {availableAdmin.map((n) => {
              const active = path === n.to || path.startsWith(`${n.to}/`);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-accent text-accent-foreground font-semibold shadow-sm"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <n.icon className={`h-4 w-4 ${active ? "text-primary" : ""}`} />
                    <span>{n.label}</span>
                  </div>
                  {n.badge && (
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {n.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {/* Account / Settings Navigation */}
      <div className="space-y-1 pt-2 border-t">
        <Link
          to="/settings"
          onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
            path === "/settings"
              ? "bg-accent text-accent-foreground font-semibold shadow-sm"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Settings className={`h-4 w-4 ${path === "/settings" ? "text-primary" : ""}`} />
          <span>Settings</span>
        </Link>
      </div>

      {/* Interactive Role Switcher & User Profile Card */}
      <div className="mt-auto space-y-2 pt-2 border-t">
        <div className="relative rounded-2xl border bg-card/60 p-3 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-gradient text-sm font-bold text-primary-foreground shadow-sm">
                {user?.name?.[0] ?? "U"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">{user?.name ?? "Guest User"}</p>
                <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={() => setRoleMenuOpen((v) => !v)}
              className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold hover:bg-muted transition"
              title="Switch demo role"
            >
              <span className={`capitalize ${roleColors[currentRole]}`}>{currentRole}</span>
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </button>
          </div>

          {/* Role selector dropdown */}
          {roleMenuOpen && (
            <div className="mt-3 space-y-1 rounded-xl border bg-background p-1.5 shadow-card">
              <p className="px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                Preview Navigation As Role:
              </p>
              {(["admin", "creator", "moderator", "viewer"] as UserRole[]).map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setRole(r);
                    setRoleMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition ${
                    currentRole === r
                      ? "bg-accent text-primary font-bold"
                      : "hover:bg-muted text-foreground"
                  }`}
                >
                  <span>{r}</span>
                  {currentRole === r && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Demo Mode Notice */}
        <div className="rounded-xl bg-primary/5 p-2.5 text-center border border-primary/10">
          <p className="text-[10px] font-medium text-muted-foreground">
            <Sparkles className="inline h-3 w-3 text-primary mr-1 -mt-0.5" />
            Frontend UI Prototype · In-Memory Mode
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-muted/40 font-sans">
      {/* Desktop Sticky Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r bg-background lg:block shadow-sm">
        {sidebar}
      </aside>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs transition-opacity"
            onClick={() => setOpen(false)}
          />
          <aside className="relative h-full w-72 bg-background shadow-2xl animate-in slide-in-from-left duration-200">
            {sidebar}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header on Mobile and Tablet */}
        <header className="flex h-14 items-center justify-between border-b bg-background px-4 lg:hidden sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <button
              className="btn btn-ghost p-2"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Logo />
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/notifications"
              className="btn btn-ghost p-2 relative"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-primary" />
              )}
            </Link>
            <div className="h-8 w-8 rounded-full bg-brand-gradient grid place-items-center text-xs font-bold text-primary-foreground">
              {user?.name?.[0] ?? "U"}
            </div>
          </div>
        </header>

        {/* Global Demo Indicator Bar */}
        <div className="bg-gradient-to-r from-primary/10 via-brand-2/10 to-primary/10 border-b border-primary/15 px-4 py-1.5 text-xs text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-medium text-foreground">Loom Studio</span>
            <span className="hidden sm:inline text-muted-foreground">
              · Integrated Video Platform
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="font-semibold text-primary capitalize">Role: {currentRole}</span>
            <Link to="/portal" className="hover:underline hidden md:inline">
              Video Portal
            </Link>
            <Link to="/record" className="hover:underline hidden md:inline">
              Studio
            </Link>
            <Link to="/settings" className="hover:underline">
              Settings
            </Link>
          </div>
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
