import { createFileRoute } from "@tanstack/react-router";
import { useVideos } from "@/lib/video-store";
import { VideoLibrary } from "@/components/video-library";

export const Route = createFileRoute("/_shell/shared")({
  head: () => ({
    meta: [
      { title: "Shared Videos — LoomClone" },
      { name: "description", content: "Videos you have marked as shared." },
      { property: "og:title", content: "Shared Videos — LoomClone" },
      { property: "og:description", content: "Videos you have marked as shared." },
    ],
  }),
  component: () => {
    const { videos } = useVideos();
    return <VideoLibrary title="Shared Videos" subtitle="Videos marked for sharing" videos={videos.filter((v) => v.shared)} emptyText="Videos you share will appear here." />;
  },
});
