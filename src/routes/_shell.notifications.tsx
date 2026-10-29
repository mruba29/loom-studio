import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Bell,
  CheckCheck,
  Trash2,
  MessageSquare,
  Video,
  ShieldAlert,
  Info,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";

export const Route = createFileRoute("/_shell/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Loom Studio" },
      {
        name: "description",
        content: "Stay up to date on comments, video processing jobs, and team activity.",
      },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { notifications, markNotificationRead, clearNotifications } = useVideos();
  const [filterType, setFilterType] = useState<string>("all");

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filtered = notifications.filter((n) => {
    if (filterType === "all") return true;
    return n.type === filterType;
  });

  const markAllRead = () => {
    notifications.forEach((n) => markNotificationRead(n.id));
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "comment":
        return <MessageSquare className="h-4 w-4 text-blue-500" />;
      case "video":
        return <Video className="h-4 w-4 text-purple-500" />;
      case "moderation":
        return <ShieldAlert className="h-4 w-4 text-amber-500" />;
      default:
        return <Info className="h-4 w-4 text-primary" />;
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                {unreadCount} new
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Activity on your videos, processing status, and workspace alerts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="btn btn-outline py-1.5 px-3 text-xs font-semibold"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
          {notifications.length > 0 && (
            <button
              onClick={clearNotifications}
              className="btn btn-ghost py-1.5 px-3 text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear all
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[
          { id: "all", label: "All Activity" },
          { id: "comment", label: "Comments" },
          { id: "video", label: "Videos" },
          { id: "moderation", label: "Moderation" },
          { id: "system", label: "System" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterType(tab.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
              filterType === tab.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border bg-card text-muted-foreground hover:bg-muted"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notification List */}
      {filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => markNotificationRead(item.id)}
              className={`p-4 rounded-2xl border transition flex items-start gap-3.5 cursor-pointer ${
                !item.read
                  ? "bg-card border-primary/30 shadow-xs ring-1 ring-primary/10"
                  : "bg-card/60 hover:bg-card border-border"
              }`}
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted border">
                {getIcon(item.type)}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-foreground flex items-center gap-2">
                    <span>{item.title}</span>
                    {!item.read && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </p>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {item.createdAt}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.message}</p>

                {item.link && (
                  <div className="pt-1.5">
                    <a
                      href={item.link}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      <span>View details</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed bg-card p-12 text-center space-y-3">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <Bell className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-foreground">You're all caught up!</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            No unread notifications at the moment. When teammates comment or jobs complete, updates
            will show up here.
          </p>
        </div>
      )}
    </div>
  );
}
