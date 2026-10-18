import { createFileRoute, Link } from "@tanstack/react-router";
import { Circle, Monitor, Camera, Mic } from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { EmptyState, VideoGrid } from "@/components/video-card";
import { filterAndSort } from "@/lib/videos";

export const Route = createFileRoute("/_shell/dashboard")({
  head: () => ({
    meta: [
      { title: "Home — LoomClone" },
      { name: "description", content: "Start a recording and see your recent videos." },
      { property: "og:title", content: "Home — LoomClone" },
      { property: "og:description", content: "Start a recording and see your recent videos." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { videos, user } = useVideos();
  const recent = filterAndSort(videos, "", "newest").slice(0, 6);
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-brand-gradient p-6 text-primary-foreground shadow-glow sm:p-10">
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">Hi {user?.name.split(" ")[0] ?? "there"}, ready to record?</h1>
        <p className="mt-2 max-w-lg text-primary-foreground/80">Capture your screen, camera and voice — then share it instead of scheduling a meeting.</p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link to="/record" className="btn bg-background px-5 py-3 text-primary hover:bg-background/90">
            <Circle className="h-4 w-4 fill-recording text-recording" /> Start Recording
          </Link>
          <div className="flex gap-3 text-sm text-primary-foreground/80">
            <span className="flex items-center gap-1"><Monitor className="h-4 w-4" /> Screen</span>
            <span className="flex items-center gap-1"><Camera className="h-4 w-4" /> Camera</span>
            <span className="flex items-center gap-1"><Mic className="h-4 w-4" /> Mic</span>
          </div>
        </div>
      </section>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Recent videos</h2>
          <Link to="/videos" className="text-sm font-semibold text-primary">View all</Link>
        </div>
        {recent.length ? (
          <VideoGrid videos={recent} />
        ) : (
          <EmptyState title="No videos yet" text="Your recordings will show up here." action={<Link to="/record" className="btn btn-primary">Record your first video</Link>} />
        )}
      </section>
    </div>
  );
}
