import { createFileRoute } from "@tanstack/react-router";
import { useVideos } from "@/lib/video-store";
import { VideoLibrary } from "@/components/video-library";

export const Route = createFileRoute("/_shell/videos/")({
  head: () => ({
    meta: [
      { title: "My Videos — LoomClone" },
      { name: "description", content: "Search, sort and manage your recordings." },
      { property: "og:title", content: "My Videos — LoomClone" },
      { property: "og:description", content: "Search, sort and manage your recordings." },
    ],
  }),
  component: () => {
    const { videos } = useVideos();
    return <VideoLibrary title="My Videos" subtitle={`${videos.length} videos in your library`} videos={videos} emptyText="Record a video to start your library." />;
  },
});
