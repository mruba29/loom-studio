import { createFileRoute } from "@tanstack/react-router";
import { useVideos } from "@/lib/video-store";
import { VideoLibrary } from "@/components/video-library";

export const Route = createFileRoute("/_shell/shared")({
  head: () => ({
    meta: [
      { title: "Shared Videos — Loom Studio" },
      { name: "description", content: "Videos marked for team or public sharing." },
    ],
  }),
  component: SharedVideosPage,
});

function SharedVideosPage() {
  const { videos } = useVideos();
  return (
    <VideoLibrary
      title="Shared Videos"
      subtitle="Videos marked for team collaboration and sharing"
      videos={videos.filter((v) => v.shared)}
      emptyText="Videos you share will appear here."
    />
  );
}
